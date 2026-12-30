import { describe, it, expect } from "vitest";
import { ManualFallbackProvider } from "@/lib/ai/manual-provider";
import {
  applyDailyAnalysisSchema,
  dailyAnalysisResponseSchema,
} from "@/lib/validation/schemas";

describe("Voice-First AI Daily Life Manager", () => {
  const provider = new ManualFallbackProvider();

  it("extracts multi-entity updates from a complex daily voice note without dropping details", async () => {
    const transcript =
      "Today I worked on LifeOS for four hours. I completed the Groq integration and fixed the authentication issue. I didn't finish my Python lesson. Tomorrow I need to complete the dashboard, apply for three jobs, and study Python for one hour. I also skipped my workout and slept only five hours.";

    const res = await provider.analyzeDailyConversation({
      transcript,
      localDate: "2026-12-30",
      timezone: "Asia/Karachi",
      workspaceContext: {
        goals: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            title: "Become an AI Engineer",
            status: "active",
            progress_type: "milestones",
            manual_progress: 30,
          },
        ],
        milestones: [],
        tasks: [
          {
            id: "22222222-2222-4222-8222-222222222222",
            title: "Python lesson module 3",
            priority: "high",
            status: "todo",
            due_at: null,
            goal_id: "11111111-1111-4111-8111-111111111111",
          },
          {
            id: "33333333-3333-4333-8333-333333333333",
            title: "Groq integration setup",
            priority: "high",
            status: "in_progress",
            due_at: null,
            goal_id: null,
          },
        ],
        habits: [
          {
            id: "44444444-4444-4444-8444-444444444444",
            title: "Daily Workout",
            is_active: true,
          },
        ],
        recentActivities: [],
        upcomingEvents: [],
      },
    });

    // Strict schema check
    expect(dailyAnalysisResponseSchema.safeParse(res).success).toBe(true);

    // Worked 4 hours activity
    expect(res.activities.length).toBeGreaterThanOrEqual(1);
    expect(res.activities[0]?.duration_minutes).toBe(240);

    // Matched existing completed task (Groq integration)
    expect(res.completed_tasks.length).toBeGreaterThanOrEqual(1);
    expect(
      res.completed_tasks.some(
        (t) => t.matched_task_id === "33333333-3333-4333-8333-333333333333"
      )
    ).toBe(true);

    // Unfinished Python lesson matched & NOT marked completed
    expect(res.updated_tasks.length).toBeGreaterThanOrEqual(1);
    expect(
      res.updated_tasks.some(
        (t) =>
          t.matched_task_id === "22222222-2222-4222-8222-222222222222" &&
          t.status === "todo" &&
          t.new_due_date === "2026-12-31"
      )
    ).toBe(true);

    // Tomorrow's intentions extracted as new tasks due tomorrow
    expect(res.new_tasks.length).toBeGreaterThanOrEqual(2);
    expect(res.new_tasks.every((t) => t.due_date === "2026-12-31")).toBe(true);

    // Skipped workout matched existing habit as completed=false
    expect(res.habits.length).toBe(1);
    expect(res.habits[0]?.matched_habit_id).toBe(
      "44444444-4444-4444-8444-444444444444"
    );
    expect(res.habits[0]?.completed).toBe(false);

    // Self-reported sleep extracted accurately
    expect(res.wellness?.sleep_hours).toBe(5);
    expect(res.wellness?.sleep_quality).toBe("poor");
    expect(res.recommendations.length).toBeGreaterThanOrEqual(1);
  });

  it("resolves today, tomorrow, and yesterday deterministically for 2026-12-30", async () => {
    const res = await provider.analyzeDailyConversation({
      transcript:
        "Yesterday I studied Python for 60 minutes. Today I worked on LifeOS for 2 hours. Tomorrow I need to ship the release.",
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

    const yesterdayAct = res.activities.find((a) => /yesterday/i.test(a.title));
    const todayAct = res.activities.find((a) => /today/i.test(a.title));
    expect(yesterdayAct?.activity_date).toBe("2026-12-29");
    expect(todayAct?.activity_date).toBe("2026-12-30");
    expect(res.new_tasks[0]?.due_date).toBe("2026-12-31");
  });

  it("rejects malformed apply payloads", () => {
    expect(
      applyDailyAnalysisSchema.safeParse({ log_date: "not-a-date" }).success
    ).toBe(false);
    expect(
      applyDailyAnalysisSchema.safeParse({
        log_date: "2026-12-30",
        wellness: { sleep_hours: 99 },
      }).success
    ).toBe(false);
  });
});
