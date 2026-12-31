import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, format } from "date-fns";
import type { HabitFrequency, HabitLog } from "@/types/database";

export const DEFAULT_TIMEZONE = "Asia/Karachi";

export function safeTimezone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TIMEZONE;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** Treat only scores at the low end of the app's 1–5 self-rating scale as low. */
export function isLowSelfRating(score: number | null): boolean {
  return score !== null && score <= 2;
}

/**
 * Returns the user's current local date as YYYY-MM-DD in their configured timezone.
 */
export function getLocalDateString(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE
): string {
  return formatInTimeZone(date, safeTimezone(timezone), "yyyy-MM-dd");
}

/**
 * Returns a human-readable date label in the user's timezone.
 */
export function formatLocalDate(
  date: Date | string,
  pattern = "EEE, MMM d, yyyy",
  timezone: string = DEFAULT_TIMEZONE
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, safeTimezone(timezone), pattern);
}

/**
 * Returns true if the given YYYY-MM-DD date string is scheduled under the habit recurrence rule.
 */
export function isHabitScheduledOnDate(
  frequency: HabitFrequency,
  dateStr: string
): boolean {
  if (!frequency || frequency.type === "daily") return true;
  if (frequency.type === "weekdays") {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return true;
    const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const days = Array.isArray(frequency.days) ? frequency.days : [1, 2, 3, 4, 5];
    return days.includes(utcDay);
  }
  return true;
}

/**
 * Calculates the current streak for a habit using actual completion logs and recurrence rules.
 * Never fabricates streaks when logs are missing.
 */
export function calculateHabitStreak(
  frequency: HabitFrequency,
  logs: Pick<HabitLog, "log_date" | "completed">[],
  todayDateStr: string
): number {
  const completedSet = new Set(
    logs.filter((l) => l.completed).map((l) => l.log_date)
  );
  if (completedSet.size === 0) return 0;

  const [y, m, d] = todayDateStr.split("-").map(Number);
  if (!y || !m || !d) return 0;

  let cursor = new Date(Date.UTC(y, m - 1, d));
  let streak = 0;

  // Allow today to be incomplete without breaking yesterday's active streak
  const todayScheduled = isHabitScheduledOnDate(frequency, todayDateStr);
  if (todayScheduled && !completedSet.has(todayDateStr)) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    const ds = cursor.toISOString().slice(0, 10);
    const scheduled = isHabitScheduledOnDate(frequency, ds);
    if (!scheduled) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (completedSet.has(ds)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Calculates actual elapsed focus session seconds from server timestamps.
 */
export function calculateFocusElapsedSeconds(session: {
  started_at: string;
  paused_at: string | null;
  ended_at: string | null;
  accumulated_pause_seconds: number;
  status: string;
}, now: Date = new Date()): number {
  const startMs = new Date(session.started_at).getTime();
  if (Number.isNaN(startMs)) return 0;

  let endMs = now.getTime();
  if (session.ended_at) {
    endMs = new Date(session.ended_at).getTime();
  } else if (session.status === "paused" && session.paused_at) {
    endMs = new Date(session.paused_at).getTime();
  }

  const rawSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
  return Math.max(0, rawSeconds - (session.accumulated_pause_seconds || 0));
}

export function getCurrentWeekBounds(timezone: string = DEFAULT_TIMEZONE): {
  start: string;
  end: string;
} {
  const zoned = toZonedTime(new Date(), safeTimezone(timezone));
  return {
    start: format(startOfWeek(zoned, { weekStartsOn: 1 }), "yyyy-MM-dd"),
    end: format(endOfWeek(zoned, { weekStartsOn: 1 }), "yyyy-MM-dd"),
  };
}

export function getCurrentMonthBounds(timezone: string = DEFAULT_TIMEZONE): {
  start: string;
  end: string;
} {
  const zoned = toZonedTime(new Date(), safeTimezone(timezone));
  return {
    start: format(startOfMonth(zoned), "yyyy-MM-dd"),
    end: format(endOfMonth(zoned), "yyyy-MM-dd"),
  };
}

export function calculateGoalProgress(goal: {
  progress_type: "milestones" | "numeric" | "manual";
  target_value: number | null;
  current_value: number | null;
  manual_progress: number | null;
}, milestones: { status: string }[] = []): number {
  if (goal.progress_type === "manual") {
    return Math.min(100, Math.max(0, Math.round(Number(goal.manual_progress ?? 0))));
  }
  if (goal.progress_type === "numeric") {
    const target = Number(goal.target_value ?? 0);
    const current = Number(goal.current_value ?? 0);
    if (target <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((current / target) * 100)));
  }
  // milestone-based
  if (milestones.length === 0) return 0;
  const completed = milestones.filter((m) => m.status === "completed").length;
  return Math.round((completed / milestones.length) * 100);
}
