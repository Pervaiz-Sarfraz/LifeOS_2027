import type { AIExtractionResponse } from "@/lib/validation/schemas";

export interface AIExtractionInput {
  message: string;
  localDate: string;
  timezone: string;
  mode: "auto" | "activity" | "task" | "goal_breakdown" | "daily_plan" | "summary";
  context?: {
    goals?: Array<{ id: string; title: string }>;
    tasks?: Array<{ id: string; title: string; priority: string; status: string }>;
    activitiesToday?: Array<{ title: string; duration_minutes: number | null; status: string }>;
  };
}

export interface AIProviderStatus {
  provider: "manual" | "groq" | "ollama";
  configured: boolean;
  model: string | null;
  message: string;
}

export interface AIProvider {
  readonly name: "manual" | "groq" | "ollama";
  getStatus(): AIProviderStatus;
  extractStructured(input: AIExtractionInput): Promise<AIExtractionResponse>;
}
