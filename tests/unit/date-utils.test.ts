import { describe, it, expect } from "vitest";
import {
  calculateFocusElapsedSeconds,
  calculateGoalProgress,
  calculateHabitStreak,
  getLocalDateString,
  isLowSelfRating,
  isHabitScheduledOnDate,
} from "@/lib/date-utils";

describe("date-utils", () => {
  it("classifies low self-ratings on the 1–5 scale without treating every score as low", () => {
    expect(isLowSelfRating(null)).toBe(false);
    expect(isLowSelfRating(1)).toBe(true);
    expect(isLowSelfRating(2)).toBe(true);
    expect(isLowSelfRating(3)).toBe(false);
    expect(isLowSelfRating(5)).toBe(false);
  });

  it("computes local date in Asia/Karachi across UTC midnight boundary", () => {
    // 2026-12-29T20:00:00Z is 2026-12-30T01:00:00+05:00 in Asia/Karachi
    const utcDate = new Date("2026-12-29T20:00:00Z");
    expect(getLocalDateString(utcDate, "UTC")).toBe("2026-12-29");
    expect(getLocalDateString(utcDate, "Asia/Karachi")).toBe("2026-12-30");
  });

  it("handles habit recurrence for selected weekdays", () => {
    const monWedFri = { type: "weekdays" as const, days: [1, 3, 5] };
    expect(isHabitScheduledOnDate(monWedFri, "2026-12-28")).toBe(true); // Monday
    expect(isHabitScheduledOnDate(monWedFri, "2026-12-29")).toBe(false); // Tuesday
    expect(isHabitScheduledOnDate(monWedFri, "2026-12-30")).toBe(true); // Wednesday
  });

  it("calculates daily habit streak accurately without fabricating missing days", () => {
    const logs = [
      { log_date: "2026-12-29", completed: true },
      { log_date: "2026-12-28", completed: true },
      { log_date: "2026-12-27", completed: true },
      { log_date: "2026-12-25", completed: true }, // gap on Dec 26
    ];
    expect(calculateHabitStreak({ type: "daily" }, logs, "2026-12-29")).toBe(3);
    expect(calculateHabitStreak({ type: "daily" }, [], "2026-12-29")).toBe(0);
  });

  it("preserves streak over unscheduled rest days", () => {
    const monWedFri = { type: "weekdays" as const, days: [1, 3, 5] };
    const logs = [
      { log_date: "2026-12-30", completed: true }, // Wed
      { log_date: "2026-12-28", completed: true }, // Mon (Tue skipped)
    ];
    expect(calculateHabitStreak(monWedFri, logs, "2026-12-30")).toBe(2);
  });

  it("calculates focus session elapsed time minus paused seconds", () => {
    const elapsed = calculateFocusElapsedSeconds(
      {
        started_at: "2026-12-29T10:00:00Z",
        paused_at: null,
        ended_at: "2026-12-29T10:45:00Z",
        accumulated_pause_seconds: 300, // 5 min pause
        status: "completed",
      },
      new Date("2026-12-29T11:00:00Z")
    );
    expect(elapsed).toBe(2400); // 40 minutes
  });

  it("calculates goal progress for milestones, numeric, and manual modes", () => {
    expect(
      calculateGoalProgress(
        { progress_type: "milestones", target_value: null, current_value: null, manual_progress: null },
        [{ status: "completed" }, { status: "pending" }, { status: "completed" }, { status: "pending" }]
      )
    ).toBe(50);

    expect(
      calculateGoalProgress({
        progress_type: "numeric",
        target_value: 200,
        current_value: 50,
        manual_progress: null,
      })
    ).toBe(25);

    expect(
      calculateGoalProgress({
        progress_type: "manual",
        target_value: null,
        current_value: null,
        manual_progress: 72,
      })
    ).toBe(72);
  });
});
