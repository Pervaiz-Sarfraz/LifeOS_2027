-- =============================================================================
-- LifeOS 2027 — Migration 001: Core & Phase 2 Multi-Tenant Schema
-- =============================================================================
-- Design principles:
-- 1. Workspace-based multi-tenancy: every tenant-owned row has workspace_id.
-- 2. Composite unique keys (workspace_id, id) + composite foreign keys enforce
--    cross-tenant referential integrity directly in PostgreSQL.
-- 3. UTC TIMESTAMPTZ for events/audit, DATE for local calendar dates.
-- 4. Year-independent design (no hard-coded 2027 expiry or reset).
-- 5. Safe archival (archived_at) for historical preservation.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Accounts & Workspaces
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT CHECK (display_name IS NULL OR char_length(display_name) <= 120),
  timezone TEXT NOT NULL DEFAULT 'Asia/Karachi' CHECK (char_length(timezone) BETWEEN 1 AND 80),
  avatar_path TEXT NULL,
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  selected_categories TEXT[] NOT NULL DEFAULT '{}',
  ai_enabled BOOLEAN NOT NULL DEFAULT false,
  ai_include_journal BOOLEAN NOT NULL DEFAULT false,
  ai_include_finance BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  slug TEXT NULL CHECK (slug IS NULL OR char_length(slug) <= 120),
  type TEXT NOT NULL DEFAULT 'personal' CHECK (type IN ('personal', 'family', 'business')),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE UNIQUE INDEX IF NOT EXISTS idx_workspaces_slug_unique
  ON public.workspaces(slug) WHERE slug IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_user_active
  ON public.workspace_members(user_id, workspace_id) WHERE status = 'active';

CREATE TRIGGER trg_workspace_members_updated_at
  BEFORE UPDATE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Life Categories
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.life_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  icon TEXT NULL CHECK (icon IS NULL OR char_length(icon) <= 40),
  color TEXT NULL CHECK (color IS NULL OR char_length(color) <= 32),
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_life_categories_workspace
  ON public.life_categories(workspace_id, sort_order) WHERE archived_at IS NULL;

CREATE TRIGGER trg_life_categories_updated_at
  BEFORE UPDATE ON public.life_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Goals & Milestones
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  category_id UUID NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  start_date DATE NULL,
  target_date DATE NULL,
  progress_type TEXT NOT NULL DEFAULT 'milestones' CHECK (progress_type IN ('milestones', 'numeric', 'manual')),
  target_value NUMERIC NULL CHECK (target_value IS NULL OR target_value >= 0),
  current_value NUMERIC NULL CHECK (current_value IS NULL OR current_value >= 0),
  unit TEXT NULL CHECK (unit IS NULL OR char_length(unit) <= 40),
  manual_progress NUMERIC NULL CHECK (manual_progress IS NULL OR (manual_progress >= 0 AND manual_progress <= 100)),
  notes TEXT NULL,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  CONSTRAINT fk_goals_category_same_ws
    FOREIGN KEY (workspace_id, category_id)
    REFERENCES public.life_categories(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_goals_workspace_status
  ON public.goals(workspace_id, status) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_goals_workspace_category
  ON public.goals(workspace_id, category_id);

CREATE TRIGGER trg_goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  goal_id UUID NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT NULL,
  due_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  CONSTRAINT fk_milestones_goal_same_ws
    FOREIGN KEY (workspace_id, goal_id)
    REFERENCES public.goals(workspace_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_milestones_workspace_goal
  ON public.milestones(workspace_id, goal_id, sort_order);

CREATE TRIGGER trg_milestones_updated_at
  BEFORE UPDATE ON public.milestones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Tasks
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  goal_id UUID NULL,
  milestone_id UUID NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240),
  description TEXT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'completed', 'cancelled')),
  is_today_priority BOOLEAN NOT NULL DEFAULT false,
  due_at TIMESTAMPTZ NULL,
  completed_at TIMESTAMPTZ NULL,
  notes TEXT NULL,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  CONSTRAINT fk_tasks_goal_same_ws
    FOREIGN KEY (workspace_id, goal_id)
    REFERENCES public.goals(workspace_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT fk_tasks_milestone_same_ws
    FOREIGN KEY (workspace_id, milestone_id)
    REFERENCES public.milestones(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status_due
  ON public.tasks(workspace_id, status, due_at) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_workspace_goal
  ON public.tasks(workspace_id, goal_id);

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Habits & Habit Logs
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  category_id UUID NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  description TEXT NULL,
  frequency JSONB NOT NULL DEFAULT '{"type": "daily"}'::jsonb,
  target_value NUMERIC NULL CHECK (target_value IS NULL OR target_value >= 0),
  unit TEXT NULL CHECK (unit IS NULL OR char_length(unit) <= 40),
  is_active BOOLEAN NOT NULL DEFAULT true,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  CONSTRAINT fk_habits_category_same_ws
    FOREIGN KEY (workspace_id, category_id)
    REFERENCES public.life_categories(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_habits_workspace_active
  ON public.habits(workspace_id, is_active) WHERE archived_at IS NULL;

CREATE TRIGGER trg_habits_updated_at
  BEFORE UPDATE ON public.habits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  habit_id UUID NOT NULL,
  log_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  value NUMERIC NULL CHECK (value IS NULL OR value >= 0),
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (habit_id, log_date),
  CONSTRAINT fk_habit_logs_habit_same_ws
    FOREIGN KEY (workspace_id, habit_id)
    REFERENCES public.habits(workspace_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_habit_logs_workspace_date
  ON public.habit_logs(workspace_id, log_date DESC);

CREATE TRIGGER trg_habit_logs_updated_at
  BEFORE UPDATE ON public.habit_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Daily Logs & Activity Entries
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.daily_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  log_date DATE NOT NULL,
  mood_score SMALLINT NULL CHECK (mood_score IS NULL OR (mood_score BETWEEN 1 AND 5)),
  energy_score SMALLINT NULL CHECK (energy_score IS NULL OR (energy_score BETWEEN 1 AND 5)),
  reflection TEXT NULL,
  gratitude TEXT NULL,
  what_went_well TEXT NULL,
  what_was_difficult TEXT NULL,
  tomorrow_priority TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, log_date),
  UNIQUE (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_daily_logs_workspace_date
  ON public.daily_logs(workspace_id, log_date DESC);

CREATE TRIGGER trg_daily_logs_updated_at
  BEFORE UPDATE ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.activity_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  daily_log_id UUID NULL,
  goal_id UUID NULL,
  task_id UUID NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240),
  description TEXT NULL,
  activity_type TEXT NOT NULL DEFAULT 'other' CHECK (
    activity_type IN ('work', 'study', 'learning', 'exercise', 'personal', 'meeting', 'focus', 'other')
  ),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('planned', 'completed', 'not_completed')),
  occurred_at TIMESTAMPTZ NULL,
  ended_at TIMESTAMPTZ NULL,
  activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
  duration_minutes INTEGER NULL CHECK (duration_minutes IS NULL OR (duration_minutes >= 0 AND duration_minutes <= 1440)),
  quantity NUMERIC NULL CHECK (quantity IS NULL OR quantity >= 0),
  unit TEXT NULL CHECK (unit IS NULL OR char_length(unit) <= 40),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (
    source IN ('manual', 'ai_chat', 'focus_timer', 'calendar', 'integration')
  ),
  source_metadata JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_activity_daily_log_same_ws
    FOREIGN KEY (workspace_id, daily_log_id)
    REFERENCES public.daily_logs(workspace_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT fk_activity_goal_same_ws
    FOREIGN KEY (workspace_id, goal_id)
    REFERENCES public.goals(workspace_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT fk_activity_task_same_ws
    FOREIGN KEY (workspace_id, task_id)
    REFERENCES public.tasks(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_activity_entries_workspace_date
  ON public.activity_entries(workspace_id, activity_date DESC, occurred_at DESC);

CREATE TRIGGER trg_activity_entries_updated_at
  BEFORE UPDATE ON public.activity_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Focus Sessions
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  task_id UUID NULL,
  goal_id UUID NULL,
  started_at TIMESTAMPTZ NOT NULL,
  paused_at TIMESTAMPTZ NULL,
  accumulated_pause_seconds INTEGER NOT NULL DEFAULT 0 CHECK (accumulated_pause_seconds >= 0),
  ended_at TIMESTAMPTZ NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'paused', 'completed', 'cancelled')),
  interruption_count INTEGER NOT NULL DEFAULT 0 CHECK (interruption_count >= 0),
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_focus_task_same_ws
    FOREIGN KEY (workspace_id, task_id)
    REFERENCES public.tasks(workspace_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT fk_focus_goal_same_ws
    FOREIGN KEY (workspace_id, goal_id)
    REFERENCES public.goals(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_focus_sessions_workspace_started
  ON public.focus_sessions(workspace_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_active
  ON public.focus_sessions(workspace_id, status) WHERE status IN ('running', 'paused');

CREATE TRIGGER trg_focus_sessions_updated_at
  BEFORE UPDATE ON public.focus_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. Journal & Mood Logs
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  title TEXT NULL CHECK (title IS NULL OR char_length(title) <= 240),
  content TEXT NOT NULL,
  entry_type TEXT NOT NULL DEFAULT 'daily_reflection' CHECK (
    entry_type IN ('daily_reflection', 'gratitude', 'idea', 'lesson', 'challenge', 'future_self_letter', 'general')
  ),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_entries_workspace_date
  ON public.journal_entries(workspace_id, entry_date DESC) WHERE archived_at IS NULL;

CREATE TRIGGER trg_journal_entries_updated_at
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.mood_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  mood_score SMALLINT NULL CHECK (mood_score IS NULL OR (mood_score BETWEEN 1 AND 5)),
  energy_score SMALLINT NULL CHECK (energy_score IS NULL OR (energy_score BETWEEN 1 AND 5)),
  note TEXT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mood_logs_workspace_recorded
  ON public.mood_logs(workspace_id, recorded_at DESC);

-- -----------------------------------------------------------------------------
-- 9. AI Conversations & Messages
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  title TEXT NOT NULL DEFAULT 'New conversation' CHECK (char_length(title) BETWEEN 1 AND 160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_workspace
  ON public.ai_conversations(workspace_id, updated_at DESC);

CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  conversation_id UUID NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  metadata JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_ai_messages_conv_same_ws
    FOREIGN KEY (workspace_id, conversation_id)
    REFERENCES public.ai_conversations(workspace_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv
  ON public.ai_messages(workspace_id, conversation_id, created_at ASC);

-- -----------------------------------------------------------------------------
-- 10. Phase 2 Tables: Vision Board, Finance, Calendar, Reviews, AI Insights
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vision_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  category_id UUID NULL,
  goal_id UUID NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  description TEXT NULL,
  image_url TEXT NULL,
  target_date DATE NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_vision_category_same_ws
    FOREIGN KEY (workspace_id, category_id)
    REFERENCES public.life_categories(workspace_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT fk_vision_goal_same_ws
    FOREIGN KEY (workspace_id, goal_id)
    REFERENCES public.goals(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_vision_items_workspace
  ON public.vision_items(workspace_id, sort_order) WHERE archived_at IS NULL;

CREATE TRIGGER trg_vision_items_updated_at
  BEFORE UPDATE ON public.vision_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.financial_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  currency TEXT NOT NULL DEFAULT 'PKR' CHECK (char_length(currency) BETWEEN 3 AND 10),
  target_amount NUMERIC(14, 2) NOT NULL CHECK (target_amount >= 0),
  current_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'archived')),
  notes TEXT NULL,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_financial_goals_workspace
  ON public.financial_goals(workspace_id, status) WHERE archived_at IS NULL;

CREATE TRIGGER trg_financial_goals_updated_at
  BEFORE UPDATE ON public.financial_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.savings_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  financial_goal_id UUID NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('deposit', 'withdrawal')),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_savings_tx_goal_same_ws
    FOREIGN KEY (workspace_id, financial_goal_id)
    REFERENCES public.financial_goals(workspace_id, id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_savings_transactions_workspace
  ON public.savings_transactions(workspace_id, transaction_date DESC);

CREATE TABLE IF NOT EXISTS public.income_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PKR' CHECK (char_length(currency) BETWEEN 3 AND 10),
  category TEXT NULL CHECK (category IS NULL OR char_length(category) <= 80),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_income_entries_workspace_date
  ON public.income_entries(workspace_id, entry_date DESC);

CREATE TABLE IF NOT EXISTS public.expense_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PKR' CHECK (char_length(currency) BETWEEN 3 AND 10),
  category TEXT NULL CHECK (category IS NULL OR char_length(category) <= 80),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expense_entries_workspace_date
  ON public.expense_entries(workspace_id, entry_date DESC);

CREATE TABLE IF NOT EXISTS public.weekly_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  review_type TEXT NOT NULL DEFAULT 'weekly' CHECK (review_type IN ('weekly', 'monthly')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  wins TEXT NULL,
  challenges TEXT NULL,
  lessons TEXT NULL,
  next_focus TEXT NULL,
  summary TEXT NULL,
  metrics JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, review_type, period_start)
);

CREATE INDEX IF NOT EXISTS idx_weekly_reviews_workspace
  ON public.weekly_reviews(workspace_id, period_start DESC);

CREATE TRIGGER trg_weekly_reviews_updated_at
  BEFORE UPDATE ON public.weekly_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.calendar_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'ical')),
  external_account_email TEXT NULL,
  token_reference TEXT NULL,
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('disconnected', 'connected', 'error')),
  last_synced_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, provider)
);

CREATE TRIGGER trg_calendar_connections_updated_at
  BEFORE UPDATE ON public.calendar_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL DEFAULT 'internal' CHECK (provider IN ('internal', 'google', 'ical')),
  provider_event_id TEXT NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240),
  description TEXT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  all_day BOOLEAN NOT NULL DEFAULT false,
  goal_id UUID NULL,
  sync_metadata JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_calendar_events_goal_same_ws
    FOREIGN KEY (workspace_id, goal_id)
    REFERENCES public.goals(workspace_id, id)
    ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_calendar_events_workspace_range
  ON public.calendar_events(workspace_id, starts_at, ends_at);

CREATE TRIGGER trg_calendar_events_updated_at
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ai_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  insight_type TEXT NOT NULL CHECK (
    insight_type IN ('daily_summary', 'weekly_summary', 'goal_breakdown', 'planning_suggestion', 'general')
  ),
  content TEXT NOT NULL,
  evidence_refs JSONB NULL,
  model_id TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_insights_workspace
  ON public.ai_insights(workspace_id, created_at DESC);
