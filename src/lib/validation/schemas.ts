import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const optionalUuidSchema = z
  .union([z.string().uuid(), z.literal(""), z.null(), z.undefined()])
  .optional()
  .transform((v) => (!v || v === "" ? null : v));

export const optionalDateSchema = z
  .union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
    z.literal(""),
    z.null(),
    z.undefined(),
  ])
  .optional()
  .transform((v) => (!v || v === "" ? null : v));

export const prioritySchema = z.enum(["low", "medium", "high", "critical"]);
export const goalStatusSchema = z.enum(["active", "paused", "completed", "archived"]);
export const progressTypeSchema = z.enum(["milestones", "numeric", "manual"]);
export const milestoneStatusSchema = z.enum(["pending", "in_progress", "completed"]);
export const taskStatusSchema = z.enum(["todo", "in_progress", "completed", "cancelled"]);
export const activityTypeSchema = z.enum([
  "work",
  "study",
  "learning",
  "exercise",
  "personal",
  "meeting",
  "focus",
  "other",
]);
export const activityStatusSchema = z.enum(["planned", "completed", "not_completed"]);
export const journalEntryTypeSchema = z.enum([
  "daily_reflection",
  "gratitude",
  "idea",
  "lesson",
  "challenge",
  "future_self_letter",
  "general",
]);

// --- Auth & Profile ---
export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required").max(120),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  timezone: z.string().trim().min(1).max(80).default("Asia/Karachi"),
});

export const profileUpdateSchema = z.object({
  display_name: z.string().trim().max(120).optional().nullable(),
  timezone: z.string().trim().min(1).max(80),
  ai_enabled: z.boolean().optional(),
  ai_include_journal: z.boolean().optional(),
  ai_include_finance: z.boolean().optional(),
});

// --- Goals & Milestones ---
export const createGoalSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  category_id: optionalUuidSchema,
  priority: prioritySchema.default("medium"),
  status: goalStatusSchema.default("active"),
  start_date: optionalDateSchema,
  target_date: optionalDateSchema,
  progress_type: progressTypeSchema.default("milestones"),
  target_value: z.coerce.number().min(0).optional().nullable(),
  current_value: z.coerce.number().min(0).optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
  manual_progress: z.coerce.number().min(0).max(100).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

export const updateGoalSchema = createGoalSchema.partial().extend({
  id: uuidSchema,
});

export const createMilestoneSchema = z.object({
  goal_id: uuidSchema,
  title: z.string().trim().min(1, "Milestone title is required").max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  due_date: optionalDateSchema,
  status: milestoneStatusSchema.default("pending"),
});

// --- Tasks ---
export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(240),
  description: z.string().trim().max(2000).optional().nullable(),
  priority: prioritySchema.default("medium"),
  status: taskStatusSchema.default("todo"),
  is_today_priority: z.boolean().default(false),
  due_at: z.string().optional().nullable(),
  goal_id: optionalUuidSchema,
  milestone_id: optionalUuidSchema,
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  id: uuidSchema,
});

// --- Habits ---
export const habitFrequencySchema = z.object({
  type: z.enum(["daily", "weekdays"]),
  days: z.array(z.number().int().min(0).max(6)).optional(),
});

export const createHabitSchema = z.object({
  title: z.string().trim().min(1, "Habit title is required").max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  category_id: optionalUuidSchema,
  frequency: habitFrequencySchema.default({ type: "daily" }),
  target_value: z.coerce.number().min(0).optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
});

export const logHabitSchema = z.object({
  habit_id: uuidSchema,
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completed: z.boolean(),
  value: z.coerce.number().min(0).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

// --- Activities ---
export const createActivitySchema = z.object({
  title: z.string().trim().min(1, "Activity title is required").max(240),
  description: z.string().trim().max(2000).optional().nullable(),
  activity_type: activityTypeSchema.default("other"),
  status: activityStatusSchema.default("completed"),
  activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  occurred_at: z.string().optional().nullable(),
  ended_at: z.string().optional().nullable(),
  duration_minutes: z.coerce.number().int().min(0).max(1440).optional().nullable(),
  quantity: z.coerce.number().min(0).optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
  goal_id: optionalUuidSchema,
  task_id: optionalUuidSchema,
  source: z
    .enum(["manual", "ai_chat", "focus_timer", "calendar", "integration"])
    .default("manual"),
});

// --- Daily Check-In ---
export const upsertDailyLogSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mood_score: z.coerce.number().int().min(1).max(5).optional().nullable(),
  energy_score: z.coerce.number().int().min(1).max(5).optional().nullable(),
  reflection: z.string().trim().max(4000).optional().nullable(),
  gratitude: z.string().trim().max(2000).optional().nullable(),
  what_went_well: z.string().trim().max(2000).optional().nullable(),
  what_was_difficult: z.string().trim().max(2000).optional().nullable(),
  tomorrow_priority: z.string().trim().max(500).optional().nullable(),
});

// --- Journal ---
export const createJournalSchema = z.object({
  title: z.string().trim().max(240).optional().nullable(),
  content: z.string().trim().min(1, "Journal content is required").max(20000),
  entry_type: journalEntryTypeSchema.default("daily_reflection"),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// --- Finance ---
export const createFinancialGoalSchema = z.object({
  title: z.string().trim().min(1).max(160),
  currency: z.string().trim().min(3).max(10).default("PKR"),
  target_amount: z.coerce.number().min(0),
  current_amount: z.coerce.number().min(0).default(0),
  target_date: optionalDateSchema,
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createSavingsTransactionSchema = z.object({
  financial_goal_id: uuidSchema,
  amount: z.coerce.number().positive("Amount must be positive"),
  transaction_type: z.enum(["deposit", "withdrawal"]),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createFinanceEntrySchema = z.object({
  entry_kind: z.enum(["income", "expense"]),
  title: z.string().trim().min(1).max(160),
  amount: z.coerce.number().positive("Amount must be positive"),
  currency: z.string().trim().min(3).max(10).default("PKR"),
  category: z.string().trim().max(80).optional().nullable(),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(500).optional().nullable(),
});

// --- Vision Board ---
export const createVisionItemSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  image_url: z
    .union([
      z.string().url("Enter a valid image URL").refine(
        (u) => u.startsWith("https://") || u.startsWith("http://"),
        "URL must use http or https"
      ),
      z.literal(""),
      z.null(),
      z.undefined(),
    ])
    .transform((v) => (!v || v === "" ? null : v)),
  category_id: optionalUuidSchema,
  goal_id: optionalUuidSchema,
  target_date: optionalDateSchema,
});

// --- Calendar ---
export const createCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1).max(240),
    description: z.string().trim().max(2000).optional().nullable(),
    starts_at: z.string().min(1),
    ends_at: z.string().min(1),
    all_day: z.boolean().default(false),
    goal_id: optionalUuidSchema,
  })
  .refine(
    (data) => {
      const start = new Date(data.starts_at).getTime();
      const end = new Date(data.ends_at).getTime();
      return !Number.isNaN(start) && !Number.isNaN(end) && end >= start;
    },
    { message: "End time must be after start time.", path: ["ends_at"] }
  );

// --- Reviews ---
export const upsertReviewSchema = z.object({
  review_type: z.enum(["weekly", "monthly"]),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  wins: z.string().trim().max(4000).optional().nullable(),
  challenges: z.string().trim().max(4000).optional().nullable(),
  lessons: z.string().trim().max(4000).optional().nullable(),
  next_focus: z.string().trim().max(2000).optional().nullable(),
  summary: z.string().trim().max(4000).optional().nullable(),
});

// --- AI Extraction Drafts (STRICT schema validation on LLM output) ---
export const aiDraftActivitySchema = z.object({
  kind: z.literal("activity"),
  title: z.string().trim().min(1).max(240),
  activity_type: activityTypeSchema.default("other"),
  status: activityStatusSchema.default("completed"),
  activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  duration_minutes: z.number().int().min(0).max(1440).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
  confidence_note: z.string().max(300).nullable().optional(),
});

export const aiDraftTaskSchema = z.object({
  kind: z.literal("task"),
  title: z.string().trim().min(1).max(240),
  priority: prioritySchema.default("medium"),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  description: z.string().max(1000).nullable().optional(),
  confidence_note: z.string().max(300).nullable().optional(),
});

export const aiDraftMilestoneSchema = z.object({
  kind: z.literal("milestone"),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000).nullable().optional(),
  suggested_due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export const aiExtractionResponseSchema = z.object({
  assistant_message: z.string().max(2000),
  clarification_needed: z.boolean().default(false),
  clarification_question: z.string().max(500).nullable().optional(),
  drafts: z
    .array(
      z.discriminatedUnion("kind", [
        aiDraftActivitySchema,
        aiDraftTaskSchema,
        aiDraftMilestoneSchema,
      ])
    )
    .max(12)
    .default([]),
});

export type AIExtractionResponse = z.infer<typeof aiExtractionResponseSchema>;
export type AIDraftItem = AIExtractionResponse["drafts"][number];

// --- Voice-First Daily Life Manager Analysis Schemas ---
export const dailyCompletedTaskSchema = z.object({
  matched_task_id: optionalUuidSchema,
  title: z.string().trim().min(1).max(240),
  completion_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  goal_id: optionalUuidSchema,
  confidence: z.enum(["high", "medium", "low"]).default("medium"),
  note: z.string().max(500).nullable().optional(),
});

export const dailyNewTaskSchema = z.object({
  title: z.string().trim().min(1).max(240),
  priority: prioritySchema.default("medium"),
  due_date: optionalDateSchema,
  goal_id: optionalUuidSchema,
  description: z.string().max(1000).nullable().optional(),
});

export const dailyUpdatedTaskSchema = z.object({
  matched_task_id: optionalUuidSchema,
  title: z.string().trim().min(1).max(240),
  status: z.enum(["todo", "in_progress"]).default("todo"),
  new_due_date: optionalDateSchema,
  reason: z.string().max(500).nullable().optional(),
});

export const dailyGoalProgressSchema = z.object({
  action: z.enum(["update_existing", "create_new"]).default("update_existing"),
  matched_goal_id: optionalUuidSchema,
  title: z.string().trim().min(1).max(200),
  progress_delta_note: z.string().max(500).nullable().optional(),
  suggested_progress_percent: z.number().min(0).max(100).nullable().optional(),
  suggested_milestones: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
});

export const dailyMilestoneUpdateSchema = z.object({
  matched_milestone_id: optionalUuidSchema,
  goal_id: optionalUuidSchema,
  title: z.string().trim().min(1).max(200),
  status: z.enum(["completed", "pending", "in_progress"]).default("completed"),
  due_date: optionalDateSchema,
});

export const dailyHabitLogSchema = z.object({
  matched_habit_id: optionalUuidSchema,
  title: z.string().trim().min(1).max(160),
  completed: z.boolean(),
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(400).nullable().optional(),
});

export const dailyActivityLogSchema = z.object({
  title: z.string().trim().min(1).max(240),
  activity_type: activityTypeSchema.default("other"),
  status: activityStatusSchema.default("completed"),
  activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  duration_minutes: z.number().int().min(0).max(1440).nullable().optional(),
  goal_id: optionalUuidSchema,
  description: z.string().max(1000).nullable().optional(),
});

export const dailyWellnessSchema = z.object({
  sleep_hours: z.number().min(0).max(24).nullable().optional(),
  sleep_quality: z.enum(["poor", "fair", "good", "great"]).nullable().optional(),
  energy_score: z.number().int().min(1).max(5).nullable().optional(),
  mood_score: z.number().int().min(1).max(5).nullable().optional(),
  exercise_note: z.string().max(500).nullable().optional(),
  physical_condition: z.string().max(500).nullable().optional(),
});

export const dailyTomorrowItemSchema = z.object({
  title: z.string().trim().min(1).max(240),
  priority: prioritySchema.default("medium"),
  time_hint: z.string().max(80).nullable().optional(),
  reason: z.string().max(400).nullable().optional(),
});

export const dailyAnalysisResponseSchema = z.object({
  summary: z.string().max(2000),
  achievements: z.array(z.string().max(400)).max(20).default([]),
  unfinished_work: z.array(z.string().max(400)).max(20).default([]),
  challenges: z.array(z.string().max(400)).max(20).default([]),
  recommendations: z.array(z.string().max(400)).max(15).default([]),
  clarifications: z.array(z.string().max(400)).max(10).default([]),
  completed_tasks: z.array(dailyCompletedTaskSchema).max(25).default([]),
  new_tasks: z.array(dailyNewTaskSchema).max(25).default([]),
  updated_tasks: z.array(dailyUpdatedTaskSchema).max(25).default([]),
  goal_progress: z.array(dailyGoalProgressSchema).max(15).default([]),
  milestones: z.array(dailyMilestoneUpdateSchema).max(20).default([]),
  habits: z.array(dailyHabitLogSchema).max(20).default([]),
  activities: z.array(dailyActivityLogSchema).max(30).default([]),
  wellness: dailyWellnessSchema.nullable().optional(),
  tomorrows_plan: z.array(dailyTomorrowItemSchema).max(15).default([]),
});

export type DailyAnalysisResponse = z.infer<typeof dailyAnalysisResponseSchema>;

export const applyDailyAnalysisSchema = z.object({
  conversation_id: optionalUuidSchema,
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  save_daily_summary: z.boolean().default(true),
  achievements: z.array(z.string().max(400)).max(20).default([]),
  unfinished_work: z.array(z.string().max(400)).max(20).default([]),
  challenges: z.array(z.string().max(400)).max(20).default([]),
  recommendations: z.array(z.string().max(400)).max(15).default([]),
  tomorrows_plan: z.array(dailyTomorrowItemSchema).max(15).default([]),
  completed_tasks: z.array(dailyCompletedTaskSchema).max(25).default([]),
  new_tasks: z.array(dailyNewTaskSchema).max(25).default([]),
  updated_tasks: z.array(dailyUpdatedTaskSchema).max(25).default([]),
  goal_progress: z.array(dailyGoalProgressSchema).max(15).default([]),
  milestones: z.array(dailyMilestoneUpdateSchema).max(20).default([]),
  habits: z.array(dailyHabitLogSchema).max(20).default([]),
  activities: z.array(dailyActivityLogSchema).max(30).default([]),
  wellness: dailyWellnessSchema.nullable().optional(),
  rejected_count: z.number().int().min(0).max(200).default(0),
});
