import type {
  AIExtractionResponse,
  DailyAnalysisResponse,
} from "@/lib/validation/schemas";

export interface WorkspaceAIContext {
  goals: Array<{ id: string; title: string; status: string; progress_type: string; manual_progress: number | null }>;
  milestones: Array<{ id: string; goal_id: string; title: string; status: string; due_date: string | null }>;
  tasks: Array<{ id: string; title: string; priority: string; status: string; due_at: string | null; goal_id: string | null }>;
  habits: Array<{ id: string; title: string; is_active: boolean }>;
  recentActivities: Array<{ title: string; activity_type: string; status: string; activity_date: string; duration_minutes: number | null }>;
  upcomingEvents: Array<{ title: string; starts_at: string; ends_at: string }>;
}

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

export interface DailyConversationInput {
  transcript: string;
  localDate: string;
  timezone: string;
  workspaceContext: WorkspaceAIContext;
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
  analyzeDailyConversation(input: DailyConversationInput): Promise<DailyAnalysisResponse>;
}
