import type {
  AIExtractionResponse,
  DailyAnalysisResponse,
} from "@/lib/validation/schemas";
import type {
  AIExtractionInput,
  AIProvider,
  AIProviderStatus,
  DailyConversationInput,
} from "./types";

function parseDurationMinutes(text: string): number | null {
  const hoursMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
  const minsMatch = text.match(/(\d+)\s*(?:minutes?|mins?|m)\b/i);
  let total = 0;
  if (hoursMatch?.[1]) total += Math.round(parseFloat(hoursMatch[1]) * 60);
  if (minsMatch?.[1]) total += parseInt(minsMatch[1], 10);
  if (total === 0) {
    if (/\bfour hours?\b/i.test(text)) total = 240;
    else if (/\bthree hours?\b/i.test(text)) total = 180;
    else if (/\btwo hours?\b/i.test(text)) total = 120;
    else if (/\bone hour\b|\ban hour\b/i.test(text)) total = 60;
    else if (/\bhalf (?:an )?hour\b/i.test(text)) total = 30;
  }
  return total > 0 && total <= 1440 ? total : null;
}

function inferActivityType(text: string) {
  if (/\b(stud(?:y|ied)|learn(?:ed|ing)?|read(?:ing)?|course|python|react|sql|ai)\b/i.test(text))
    return "study" as const;
  if (/\b(work(?:out|ed)?|gym|run|walk|exercise|pushups|cardio)\b/i.test(text))
    return "exercise" as const;
  if (/\b(meeting|call|sync|standup|interview)\b/i.test(text))
    return "meeting" as const;
  if (/\b(work|build|cod(?:e|ed|ing)|project|task|design|ship)\b/i.test(text))
    return "work" as const;
  if (/\b(family|friend|dinner|home|personal|rest)\b/i.test(text))
    return "personal" as const;
  return "other" as const;
}

function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function findBestTitleMatch<T extends { id: string; title: string }>(
  items: T[],
  clause: string
): T | undefined {
  const lower = clause.toLowerCase();
  const words = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  if (words.length === 0) return undefined;
  let best: { item: T; score: number } | undefined;
  for (const item of items) {
    const itLower = item.title.toLowerCase();
    const score = words.filter((w) => itLower.includes(w)).length;
    if (score >= 1 && (!best || score > best.score)) {
      best = { item, score };
    }
  }
  return best?.item;
}

/**
 * Permanent manual/rule-based fallback provider.
 * Works with zero external API keys or internet access.
 */
export class ManualFallbackProvider implements AIProvider {
  readonly name = "manual" as const;

  getStatus(): AIProviderStatus {
    return {
      provider: "manual",
      configured: true,
      model: "rule-based-local",
      message: "Manual mode active (rule-based parser; no external AI API called).",
    };
  }

  async extractStructured(input: AIExtractionInput): Promise<AIExtractionResponse> {
    const text = input.message.trim();
    if (!text) {
      return {
        assistant_message: "Please enter what you did or what you plan to do.",
        clarification_needed: true,
        clarification_question: "What activity or task would you like to capture?",
        drafts: [],
      };
    }

    const isTomorrow = /\btomorrow\b/i.test(text);
    const isYesterday = /\byesterday\b/i.test(text);
    const targetDate = isTomorrow
      ? addDaysIso(input.localDate, 1)
      : isYesterday
      ? addDaysIso(input.localDate, -1)
      : input.localDate;
    const isIntention =
      /\b(need to|want to|will|plan to|going to|should|tomorrow i|remind me|todo)\b/i.test(
        text
      ) || input.mode === "task";
    const duration = parseDurationMinutes(text);

    if (input.mode === "goal_breakdown") {
      return {
        assistant_message:
          "AI provider is in manual mode. Here is a starter 3-milestone draft you can edit before confirming.",
        clarification_needed: false,
        clarification_question: null,
        drafts: [
          {
            kind: "milestone",
            title: "Define scope and baseline",
            description: `Clarify success criteria for: ${text.slice(0, 140)}`,
            suggested_due_date: addDaysIso(input.localDate, 14),
          },
          {
            kind: "milestone",
            title: "Complete core execution phase",
            description: "Break down weekly actions and track steady progress.",
            suggested_due_date: addDaysIso(input.localDate, 45),
          },
          {
            kind: "milestone",
            title: "Review results and finish",
            description: "Validate outcomes, document lessons, and finalize.",
            suggested_due_date: addDaysIso(input.localDate, 75),
          },
        ],
      };
    }

    if (isIntention) {
      return {
        assistant_message:
          "Parsed as a planned task draft (manual mode). Review and edit the fields before saving.",
        clarification_needed: false,
        clarification_question: null,
        drafts: [
          {
            kind: "task",
            title: text.slice(0, 200),
            priority: /\b(urgent|important|critical|asap)\b/i.test(text)
              ? "high"
              : "medium",
            due_date: targetDate,
            description: null,
            confidence_note: "Created by local rule-based parser (never auto-completed).",
          },
        ],
      };
    }

    return {
      assistant_message:
        "Parsed as an activity draft (manual mode). Please confirm duration, type, and status before saving.",
      clarification_needed: duration === null,
      clarification_question:
        duration === null
          ? "How long did this activity take (in minutes)?"
          : null,
      drafts: [
        {
          kind: "activity",
          title: text.slice(0, 200),
          activity_type: inferActivityType(text),
          status: /\b(completed|finished|did|studied|worked|ran|exercised|spent)\b/i.test(text)
            ? "completed"
            : "planned",
          activity_date: targetDate,
          duration_minutes: duration,
          description: null,
          confidence_note:
            "Parsed locally without external AI. Edit any field before confirming.",
        },
      ],
    };
  }

  async analyzeDailyConversation(
    input: DailyConversationInput
  ): Promise<DailyAnalysisResponse> {
    const tomorrow = addDaysIso(input.localDate, 1);
    const sentences = input.transcript
      .split(/[.!?;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const achievements: string[] = [];
    const unfinished_work: string[] = [];
    const challenges: string[] = [];
    const recommendations: string[] = [];
    const clarifications: string[] = [];
    const completed_tasks: DailyAnalysisResponse["completed_tasks"] = [];
    const new_tasks: DailyAnalysisResponse["new_tasks"] = [];
    const updated_tasks: DailyAnalysisResponse["updated_tasks"] = [];
    const goal_progress: DailyAnalysisResponse["goal_progress"] = [];
    const habits: DailyAnalysisResponse["habits"] = [];
    const activities: DailyAnalysisResponse["activities"] = [];
    const tomorrows_plan: DailyAnalysisResponse["tomorrows_plan"] = [];

    let sleepHours: number | null = null;
    let exerciseNote: string | null = null;
    let physicalCondition: string | null = null;

    for (const s of sentences) {
      const lower = s.toLowerCase();

      // Sleep tracking (only explicitly reported)
      const sleepMatch = lower.match(/slept(?:\s+only)?\s+(\d+(?:\.\d+)?|five|six|seven|eight|four)\s+hours?/i);
      if (sleepMatch?.[1]) {
        const map: Record<string, number> = {
          four: 4, five: 5, six: 6, seven: 7, eight: 8,
        };
        sleepHours = map[sleepMatch[1].toLowerCase()] ?? parseFloat(sleepMatch[1]);
        if (sleepHours < 6) {
          challenges.push(`Low sleep reported (${sleepHours}h).`);
          recommendations.push("Prioritize rest tonight to protect tomorrow's focus.");
        }
      }

      // Skipped / completed workout
      if (/\b(skipped|missed)\b.*\b(workout|gym|exercise|run)\b/i.test(s)) {
        exerciseNote = "Workout skipped today.";
        const matchedHabit = findBestTitleMatch(input.workspaceContext.habits, s);
        habits.push({
          matched_habit_id: matchedHabit?.id ?? null,
          title: matchedHabit?.title ?? "Workout",
          completed: false,
          log_date: input.localDate,
          note: "Self-reported as skipped.",
        });
        unfinished_work.push(s);
        continue;
      }

      // Tomorrow / future plans (never auto-completed!)
      if (/\b(tomorrow|need to|plan to|will)\b/i.test(s) && !/\b(completed|finished|applied|worked)\b/i.test(s)) {
        const cleaned = s.replace(/^(tomorrow\s+i\s+(need\s+to|will|plan\s+to)\s+)/i, "").trim();
        const items = cleaned
          .split(/,\s*(?:and\s+)?|\s+and\s+/i)
          .map((x) => x.trim())
          .filter((x) => x.length >= 3);
        for (const item of items) {
          const matchedGoal = findBestTitleMatch(input.workspaceContext.goals, item);
          new_tasks.push({
            title: item.charAt(0).toUpperCase() + item.slice(1),
            priority: "medium",
            due_date: tomorrow,
            goal_id: matchedGoal?.id ?? null,
            description: "Extracted from daily update intention.",
          });
          tomorrows_plan.push({
            title: item.charAt(0).toUpperCase() + item.slice(1),
            priority: "medium",
            time_hint: null,
            reason: "Stated intention for tomorrow.",
          });
        }
        continue;
      }

      // Unfinished / didn't finish
      if (/\b(didn'?t finish|could not finish|couldn'?t finish|unfinished|incomplete)\b/i.test(s)) {
        unfinished_work.push(s);
        const matchedTask = findBestTitleMatch(input.workspaceContext.tasks, s);
        updated_tasks.push({
          matched_task_id: matchedTask?.id ?? null,
          title: matchedTask?.title ?? s.slice(0, 160),
          status: "todo",
          new_due_date: tomorrow,
          reason: "Unfinished today — suggested carry forward to tomorrow.",
        });
        if (!matchedTask) {
          clarifications.push(`Could not match "${s}" to an existing task. Please verify before saving.`);
        }
        continue;
      }

      // Completed / fixed / applied
      if (/\b(completed|finished|fixed|applied for|shipped)\b/i.test(s)) {
        achievements.push(s);
        const matchedTask = findBestTitleMatch(input.workspaceContext.tasks, s);
        const matchedGoal = findBestTitleMatch(input.workspaceContext.goals, s);
        completed_tasks.push({
          matched_task_id: matchedTask?.id ?? null,
          title: matchedTask?.title ?? s.slice(0, 180),
          completion_date: input.localDate,
          goal_id: matchedGoal?.id ?? null,
          confidence: matchedTask ? "high" : "medium",
          note: matchedTask ? "Matched existing task." : "No matching existing task found.",
        });
        continue;
      }

      // General worked / studied activities
      const duration = parseDurationMinutes(s);
      if (duration || /\b(worked on|studied|learned|built|practiced)\b/i.test(s)) {
        const matchedGoal = findBestTitleMatch(input.workspaceContext.goals, s);
        const activityDate = /\byesterday\b/i.test(s)
          ? addDaysIso(input.localDate, -1)
          : /\btomorrow\b/i.test(s)
          ? tomorrow
          : input.localDate;
        activities.push({
          title: s.slice(0, 200),
          activity_type: inferActivityType(s),
          status: /\btomorrow\b/i.test(s) ? "planned" : "completed",
          activity_date: activityDate,
          duration_minutes: duration,
          goal_id: matchedGoal?.id ?? null,
          description: null,
        });
        if (!/\btomorrow\b/i.test(s)) achievements.push(s);
      }

      // New goal intention
      if (/\bi want to become\b|\bmy goal is\b/i.test(s)) {
        const matchedGoal = findBestTitleMatch(input.workspaceContext.goals, s);
        goal_progress.push({
          action: matchedGoal ? "update_existing" : "create_new",
          matched_goal_id: matchedGoal?.id ?? null,
          title: matchedGoal?.title ?? s.slice(0, 140),
          progress_delta_note: "Detected goal mention in update.",
          suggested_progress_percent: null,
          suggested_milestones: matchedGoal
            ? []
            : ["Define learning/action roadmap", "Complete first milestone project", "Review progress"],
        });
      }

      if (/\b(tired|exhausted|sore|headache|energized|fresh)\b/i.test(s)) {
        physicalCondition = s;
      }
    }

    if (unfinished_work.length > 0 && recommendations.length === 0) {
      recommendations.push("Schedule your unfinished item first tomorrow before new tasks.");
    }

    return {
      summary: `Manual rule-based analysis extracted ${completed_tasks.length} completed task(s), ${new_tasks.length} new task(s), ${updated_tasks.length} unfinished item(s), ${activities.length} activity log(s), and ${habits.length} habit update(s).`,
      achievements,
      unfinished_work,
      challenges,
      recommendations,
      clarifications,
      completed_tasks,
      new_tasks,
      updated_tasks,
      goal_progress,
      milestones: [],
      habits,
      activities,
      wellness:
        sleepHours !== null || exerciseNote !== null || physicalCondition !== null
          ? {
              sleep_hours: sleepHours,
              sleep_quality: sleepHours !== null ? (sleepHours < 6 ? "poor" : sleepHours < 7 ? "fair" : "good") : null,
              energy_score: null,
              mood_score: null,
              exercise_note: exerciseNote,
              physical_condition: physicalCondition,
            }
          : null,
      tomorrows_plan,
    };
  }
}
