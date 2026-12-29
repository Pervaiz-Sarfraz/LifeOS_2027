import { describe, it, expect } from "vitest";
import { ManualFallbackProvider } from "@/lib/ai/manual-provider";
import {
  aiExtractionResponseSchema,
  createGoalSchema,
  createTaskSchema,
  createVisionItemSchema,
} from "@/lib/validation/schemas";

describe("ManualFallbackProvider & AI validation", () => {
  const provider = new ManualFallbackProvider();

  it("extracts completed study activity with parsed duration", async () => {
    const res = await provider.extractStructured({
      message: "I studied React for two hours today.",
      localDate: "2026-12-29",
      timezone: "Asia/Karachi",
      mode: "auto",
    });

    expect(aiExtractionResponseSchema.safeParse(res).success).toBe(true);
    expect(res.drafts.length).toBe(1);
    const d = res.drafts[0]!;
    expect(d.kind).toBe("activity");
    if (d.kind === "activity") {
      expect(d.activity_type).toBe("study");
      expect(d.status).toBe("completed");
      expect(d.duration_minutes).toBe(120);
      expect(d.activity_date).toBe("2026-12-29");
    }
  });

  it("never marks future intentions as completed activities", async () => {
    const res = await provider.extractStructured({
      message: "Tomorrow I need to apply for three jobs.",
      localDate: "2026-12-29",
      timezone: "Asia/Karachi",
      mode: "auto",
    });

    expect(res.drafts.length).toBe(1);
    const d = res.drafts[0]!;
    expect(d.kind).toBe("task");
    if (d.kind === "task") {
      expect(d.due_date).toBe("2026-12-30");
    }
  });

  it("generates editable milestone drafts for goal_breakdown mode", async () => {
    const res = await provider.extractStructured({
      message: "Break my goal of becoming an AI engineer into milestones.",
      localDate: "2026-12-29",
      timezone: "Asia/Karachi",
      mode: "goal_breakdown",
    });

    expect(res.drafts.length).toBe(3);
    expect(res.drafts.every((d) => d.kind === "milestone")).toBe(true);
  });

  it("rejects malformed URLs in vision board items", () => {
    const invalid = createVisionItemSchema.safeParse({
      title: "Bad link",
      image_url: "javascript:alert(1)",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates goal and task schemas strictly", () => {
    expect(createGoalSchema.safeParse({ title: "" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "Ship LifeOS" }).success).toBe(true);
  });
});
