import type { AIExtractionResponse } from "@/lib/validation/schemas";
import type { AIExtractionInput, AIProvider, AIProviderStatus } from "./types";

function parseDurationMinutes(text: string): number | null {
  const hoursMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
  const minsMatch = text.match(/(\d+)\s*(?:minutes?|mins?|m)\b/i);
  let total = 0;
  if (hoursMatch?.[1]) total += Math.round(parseFloat(hoursMatch[1]) * 60);
  if (minsMatch?.[1]) total += parseInt(minsMatch[1], 10);
  if (total === 0) {
    if (/\btwo hours?\b/i.test(text)) total = 120;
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
      message: "Manual mode active (rule-based draft parser; no external AI API called).",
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
    const targetDate = isTomorrow ? addDaysIso(input.localDate, 1) : input.localDate;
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
}
