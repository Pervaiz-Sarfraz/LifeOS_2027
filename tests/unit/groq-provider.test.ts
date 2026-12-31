import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAIProvider, getConfiguredAIStatus } from "@/lib/ai";
import { GroqProvider } from "@/lib/ai/groq-provider";

function groqResponse(
  content: string,
  options: { finishReason?: string; refusal?: string } = {}
): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: options.finishReason ?? "stop",
          message: { content, refusal: options.refusal ?? null },
        },
      ],
    }),
    { status: 200 }
  );
}

function quickResult(overrides: Record<string, unknown> = {}) {
  return {
    assistant_message: "I prepared two drafts for review.",
    clarification_needed: false,
    clarification_question: null,
    drafts: [],
    ...overrides,
  };
}

function dailyResult(overrides: Record<string, unknown> = {}) {
  return {
    summary: "A steady day with two activities planned.",
    achievements: [],
    unfinished_work: [],
    challenges: [],
    recommendations: [],
    clarifications: [],
    completed_tasks: [],
    new_tasks: [],
    updated_tasks: [],
    goal_progress: [],
    milestones: [],
    habits: [],
    activities: [],
    wellness: null,
    tomorrows_plan: [],
    ...overrides,
  };
}

function assertStrictObjectSchema(schema: Record<string, unknown>): void {
  if (schema.type === "object") {
    expect(schema.additionalProperties).toBe(false);
    const properties = schema.properties as Record<string, unknown>;
    expect(schema.required).toEqual(Object.keys(properties));
    for (const nested of Object.values(properties)) {
      assertStrictObjectSchema(nested as Record<string, unknown>);
    }
  }

  if (Array.isArray(schema.anyOf)) {
    for (const nested of schema.anyOf) {
      if (typeof nested === "object" && nested !== null) {
        assertStrictObjectSchema(nested as Record<string, unknown>);
      }
    }
  }

  if (typeof schema.items === "object" && schema.items !== null) {
    assertStrictObjectSchema(schema.items as Record<string, unknown>);
  }
}

describe("GroqProvider", () => {
  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("GROQ_MODEL", "openai/gpt-oss-20b");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends a strict response schema and validates a quick extraction", async () => {
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return groqResponse(JSON.stringify(quickResult()));
      })
    );

    const result = await new GroqProvider().extractStructured({
      message: "I studied Python for an hour.",
      localDate: "2026-12-30",
      timezone: "Asia/Karachi",
      mode: "auto",
    });

    expect(result.assistant_message).toBe("I prepared two drafts for review.");
    const body = requestBody as {
      max_completion_tokens: number;
      response_format: {
        type: string;
        json_schema: { strict: boolean; schema: Record<string, unknown> };
      };
    };
    expect(body.max_completion_tokens).toBe(2_048);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    assertStrictObjectSchema(body.response_format.json_schema.schema);
  });

  it("reports sanitized validation paths for an invalid structured response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => groqResponse(JSON.stringify(quickResult({ assistant_message: 42 }))))
    );

    await expect(
      new GroqProvider().extractStructured({
        message: "I studied Python for an hour.",
        localDate: "2026-12-30",
        timezone: "Asia/Karachi",
        mode: "auto",
      })
    ).rejects.toThrow("assistant_message: has an unsupported type or shape");
  });

  it("reports actionable fields for out-of-range daily values", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        groqResponse(
          JSON.stringify(
            dailyResult({
              activities: [
                {
                  title: "Python study",
                  activity_type: "study",
                  status: "completed",
                  activity_date: "2026-12-30",
                  duration_minutes: 1_441,
                  goal_id: null,
                  description: null,
                },
              ],
              wellness: {
                sleep_hours: 25,
                sleep_quality: null,
                energy_score: 6,
                mood_score: 3,
                exercise_note: null,
                physical_condition: null,
              },
            })
          )
        )
      )
    );

    await expect(
      new GroqProvider().analyzeDailyConversation({
        transcript: "I studied Python and slept 25 hours.",
        localDate: "2026-12-30",
        timezone: "Asia/Karachi",
        workspaceContext: {
          goals: [],
          milestones: [],
          tasks: [],
          habits: [],
          recentActivities: [],
          upcomingEvents: [],
        },
      })
    ).rejects.toThrow(
      "activities.0.duration_minutes: exceeds the number limit of 1440"
    );
  });

  it("returns the array field and cap when a response exceeds application limits", async () => {
    const tooManyActivities = Array.from({ length: 31 }, (_, index) => ({
      title: `Study session ${index + 1}`,
      activity_type: "study",
      status: "completed",
      activity_date: "2026-12-30",
      duration_minutes: 30,
      goal_id: null,
      description: null,
    }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        groqResponse(JSON.stringify(dailyResult({ activities: tooManyActivities })))
      )
    );

    await expect(
      new GroqProvider().analyzeDailyConversation({
        transcript: "I completed many study sessions.",
        localDate: "2026-12-30",
        timezone: "Asia/Karachi",
        workspaceContext: {
          goals: [],
          milestones: [],
          tasks: [],
          habits: [],
          recentActivities: [],
          upcomingEvents: [],
        },
      })
    ).rejects.toThrow("activities: exceeds the array limit of 30");
  });

  it("returns a clear truncation error when Groq reports finish_reason=length", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => groqResponse("{\"summary\":", { finishReason: "length" }))
    );

    await expect(
      new GroqProvider().analyzeDailyConversation({
        transcript: "A long update",
        localDate: "2026-12-30",
        timezone: "Asia/Karachi",
        workspaceContext: {
          goals: [],
          milestones: [],
          tasks: [],
          habits: [],
          recentActivities: [],
          upcomingEvents: [],
        },
      })
    ).rejects.toThrow("reached its output limit");
  });

  it("handles malformed and refused responses without exposing provider text", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => groqResponse("not-json")));
    await expect(
      new GroqProvider().extractStructured({
        message: "Study Python",
        localDate: "2026-12-30",
        timezone: "Asia/Karachi",
        mode: "auto",
      })
    ).rejects.toThrow("Groq returned malformed JSON");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => groqResponse("", { refusal: "private refusal detail" }))
    );
    await expect(
      new GroqProvider().extractStructured({
        message: "Study Python",
        localDate: "2026-12-30",
        timezone: "Asia/Karachi",
        mode: "auto",
      })
    ).rejects.toThrow("Groq declined to process this update");
  });

  it("preserves multiple daily entities in a valid response", async () => {
    const activities = [
      {
        title: "Python study",
        activity_type: "study",
        status: "completed",
        activity_date: "2026-12-30",
        duration_minutes: 60,
        goal_id: null,
        description: null,
      },
      {
        title: "Evening walk",
        activity_type: "exercise",
        status: "completed",
        activity_date: "2026-12-30",
        duration_minutes: 30,
        goal_id: null,
        description: null,
      },
    ];
    const newTasks = [
      {
        title: "Finish dashboard review",
        priority: "high",
        due_date: "2026-12-31",
        goal_id: null,
        description: null,
      },
      {
        title: "Apply for two jobs",
        priority: "medium",
        due_date: "2026-12-31",
        goal_id: null,
        description: null,
      },
    ];
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return groqResponse(JSON.stringify(dailyResult({ activities, new_tasks: newTasks })));
      })
    );

    const result = await new GroqProvider().analyzeDailyConversation({
      transcript:
        "Today I studied Python for one hour and walked for 30 minutes. Tomorrow I will review the dashboard and apply for two jobs.",
      localDate: "2026-12-30",
      timezone: "Asia/Karachi",
      workspaceContext: {
        goals: [],
        milestones: [],
        tasks: [],
        habits: [],
        recentActivities: [],
        upcomingEvents: [],
      },
    });

    expect(result.activities.map((item) => item.title)).toEqual([
      "Python study",
      "Evening walk",
    ]);
    expect(result.new_tasks.map((item) => item.title)).toEqual([
      "Finish dashboard review",
      "Apply for two jobs",
    ]);
    const body = requestBody as {
      max_completion_tokens: number;
      response_format: { json_schema: { schema: Record<string, unknown> } };
    };
    expect(body.max_completion_tokens).toBe(8_192);
    assertStrictObjectSchema(body.response_format.json_schema.schema);
  });

  it("leaves invalid workspace references unlinked and flags the normalization", async () => {
    const invalidReference = dailyResult({
      completed_tasks: [
        {
          matched_task_id: "not-a-uuid",
          title: "Finish the dashboard",
          completion_date: "2026-12-30",
          goal_id: null,
          confidence: "high",
          note: null,
        },
      ],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => groqResponse(JSON.stringify(invalidReference)))
    );

    const result = await new GroqProvider().analyzeDailyConversation({
      transcript: "I finished the dashboard.",
      localDate: "2026-12-30",
      timezone: "Asia/Karachi",
      workspaceContext: {
        goals: [],
        milestones: [],
        tasks: [],
        habits: [],
        recentActivities: [],
        upcomingEvents: [],
      },
    });

    expect(result.completed_tasks[0]?.matched_task_id).toBeNull();
    expect(result.clarifications).toContain(
      "1 record link(s) could not be verified, so they were left unlinked for review."
    );
  });

  it("reports the effective manual provider when Groq is selected without a key", () => {
    vi.stubEnv("GROQ_API_KEY", "");

    expect(getAIProvider().name).toBe("manual");
    expect(getConfiguredAIStatus()).toMatchObject({
      provider: "manual",
      configured: false,
      model: "rule-based-local",
    });
  });

  it("selects Groq when both provider and server key are configured", () => {
    expect(getAIProvider().name).toBe("groq");
    expect(getConfiguredAIStatus()).toMatchObject({
      provider: "groq",
      configured: true,
      model: "openai/gpt-oss-20b",
    });
  });

  it("uses manual mode when the configured model lacks strict JSON Schema support", () => {
    vi.stubEnv("GROQ_MODEL", "llama-3.3-70b-versatile");

    expect(getAIProvider().name).toBe("manual");
    expect(getConfiguredAIStatus()).toMatchObject({
      provider: "manual",
      configured: false,
      model: "rule-based-local",
    });
    expect(getConfiguredAIStatus().message).toContain("does not support strict JSON Schema output");
  });
});
