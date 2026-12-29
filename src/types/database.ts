export type WorkspaceType = "personal" | "family" | "business";
export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type Priority = "low" | "medium" | "high" | "critical";
export type GoalStatus = "active" | "paused" | "completed" | "archived";
export type ProgressType = "milestones" | "numeric" | "manual";
export type MilestoneStatus = "pending" | "in_progress" | "completed";
export type TaskStatus = "todo" | "in_progress" | "completed" | "cancelled";
export type ActivityType =
  | "work"
  | "study"
  | "learning"
  | "exercise"
  | "personal"
  | "meeting"
  | "focus"
  | "other";
export type ActivityStatus = "planned" | "completed" | "not_completed";
export type ActivitySource =
  | "manual"
  | "ai_chat"
  | "focus_timer"
  | "calendar"
  | "integration";
export type FocusStatus = "running" | "paused" | "completed" | "cancelled";
export type JournalEntryType =
  | "daily_reflection"
  | "gratitude"
  | "idea"
  | "lesson"
  | "challenge"
  | "future_self_letter"
  | "general";
export type AIProviderName = "manual" | "groq" | "ollama";

export interface Profile {
  id: string;
  display_name: string | null;
  timezone: string;
  avatar_path: string | null;
  onboarding_completed: boolean;
  selected_categories: string[];
  ai_enabled: boolean;
  ai_include_journal: boolean;
  ai_include_finance: boolean;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string | null;
  type: WorkspaceType;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface LifeCategory {
  id: string;
  workspace_id: string;
  name: string;
  icon: string | null;
  color: string | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  workspace_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  priority: Priority;
  status: GoalStatus;
  start_date: string | null;
  target_date: string | null;
  progress_type: ProgressType;
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  manual_progress: number | null;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  workspace_id: string;
  goal_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: MilestoneStatus;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  workspace_id: string;
  goal_id: string | null;
  milestone_id: string | null;
  title: string;
  description: string | null;
  priority: Priority;
  status: TaskStatus;
  is_today_priority: boolean;
  due_at: string | null;
  completed_at: string | null;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface HabitFrequency {
  type: "daily" | "weekdays";
  days?: number[]; // 0=Sunday .. 6=Saturday
}

export interface Habit {
  id: string;
  workspace_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  frequency: HabitFrequency;
  target_value: number | null;
  unit: string | null;
  is_active: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  workspace_id: string;
  habit_id: string;
  log_date: string;
  completed: boolean;
  value: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyLog {
  id: string;
  workspace_id: string;
  log_date: string;
  mood_score: number | null;
  energy_score: number | null;
  reflection: string | null;
  gratitude: string | null;
  what_went_well: string | null;
  what_was_difficult: string | null;
  tomorrow_priority: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityEntry {
  id: string;
  workspace_id: string;
  daily_log_id: string | null;
  goal_id: string | null;
  task_id: string | null;
  title: string;
  description: string | null;
  activity_type: ActivityType;
  status: ActivityStatus;
  occurred_at: string | null;
  ended_at: string | null;
  activity_date: string;
  duration_minutes: number | null;
  quantity: number | null;
  unit: string | null;
  source: ActivitySource;
  source_metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface FocusSession {
  id: string;
  workspace_id: string;
  task_id: string | null;
  goal_id: string | null;
  started_at: string;
  paused_at: string | null;
  accumulated_pause_seconds: number;
  ended_at: string | null;
  status: FocusStatus;
  interruption_count: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  workspace_id: string;
  title: string | null;
  content: string;
  entry_type: JournalEntryType;
  entry_date: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MoodLog {
  id: string;
  workspace_id: string;
  mood_score: number | null;
  energy_score: number | null;
  note: string | null;
  recorded_at: string;
  created_at: string;
}

export interface VisionItem {
  id: string;
  workspace_id: string;
  category_id: string | null;
  goal_id: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  target_date: string | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinancialGoal {
  id: string;
  workspace_id: string;
  title: string;
  currency: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  status: "active" | "completed" | "paused" | "archived";
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavingsTransaction {
  id: string;
  workspace_id: string;
  financial_goal_id: string;
  amount: number;
  transaction_type: "deposit" | "withdrawal";
  transaction_date: string;
  notes: string | null;
  created_at: string;
}

export interface FinanceEntry {
  id: string;
  workspace_id: string;
  title: string;
  amount: number;
  currency: string;
  category: string | null;
  entry_date: string;
  notes: string | null;
  created_at: string;
}

export interface WeeklyReview {
  id: string;
  workspace_id: string;
  review_type: "weekly" | "monthly";
  period_start: string;
  period_end: string;
  wins: string | null;
  challenges: string | null;
  lessons: string | null;
  next_focus: string | null;
  summary: string | null;
  metrics: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  workspace_id: string;
  provider: "internal" | "google" | "ical";
  provider_event_id: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  goal_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}
