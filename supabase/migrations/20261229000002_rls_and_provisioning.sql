-- =============================================================================
-- LifeOS 2027 — Migration 002: Row Level Security & Workspace Provisioning
-- =============================================================================
-- Every table exposed via Supabase APIs has RLS enabled.
-- Explicit SELECT, INSERT, UPDATE, and DELETE policies enforce workspace
-- membership using auth.uid(). No policy trusts a client-supplied user_id.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Helper Functions (fixed search_path, minimal privileges)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_workspace_member(target_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_workspace_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_workspace_role(
  target_workspace_id UUID,
  allowed_roles TEXT[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND wm.role = ANY (allowed_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.has_workspace_role(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_workspace_role(UUID, TEXT[]) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Enable RLS on all tables
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.life_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mood_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vision_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 3. Profiles policies (own profile only)
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_delete_own ON public.profiles;
CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO authenticated
  USING (id = auth.uid());

-- -----------------------------------------------------------------------------
-- 4. Workspaces & Workspace Members policies
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS workspaces_select_member ON public.workspaces;
CREATE POLICY workspaces_select_member ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id));

-- Workspaces are provisioned by the trusted server/trigger function; direct
-- client inserts are only allowed when created_by = auth.uid() and personal.
DROP POLICY IF EXISTS workspaces_insert_own ON public.workspaces;
CREATE POLICY workspaces_insert_own ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND type = 'personal');

DROP POLICY IF EXISTS workspaces_update_owner ON public.workspaces;
CREATE POLICY workspaces_update_owner ON public.workspaces
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_workspace_role(id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS workspaces_delete_owner ON public.workspaces;
CREATE POLICY workspaces_delete_owner ON public.workspaces
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(id, ARRAY['owner']));

-- Users can only view memberships in workspaces they belong to.
-- Direct client INSERT/UPDATE/DELETE of arbitrary memberships is blocked:
-- provisioning is performed via the SECURITY DEFINER provisioning function.
DROP POLICY IF EXISTS workspace_members_select_own ON public.workspace_members;
CREATE POLICY workspace_members_select_own ON public.workspace_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS workspace_members_insert_denied ON public.workspace_members;
CREATE POLICY workspace_members_insert_denied ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS workspace_members_update_denied ON public.workspace_members;
CREATE POLICY workspace_members_update_denied ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS workspace_members_delete_owner ON public.workspace_members;
CREATE POLICY workspace_members_delete_owner ON public.workspace_members
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner']) AND user_id <> auth.uid());

-- -----------------------------------------------------------------------------
-- 5. Standard Tenant-Scoped Policies for every workspace-owned table
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'life_categories',
    'goals',
    'milestones',
    'tasks',
    'habits',
    'habit_logs',
    'daily_logs',
    'activity_entries',
    'focus_sessions',
    'journal_entries',
    'mood_logs',
    'ai_conversations',
    'ai_messages',
    'vision_items',
    'financial_goals',
    'savings_transactions',
    'income_entries',
    'expense_entries',
    'weekly_reviews',
    'calendar_connections',
    'calendar_events',
    'ai_insights'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select_ws ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_select_ws ON public.%I FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_insert_ws ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_insert_ws ON public.%I FOR INSERT TO authenticated WITH CHECK (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''member'']))',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_update_ws ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_update_ws ON public.%I FOR UPDATE TO authenticated USING (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''member''])) WITH CHECK (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''member'']))',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_delete_ws ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_delete_ws ON public.%I FOR DELETE TO authenticated USING (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''member'']))',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Secure, Idempotent Workspace Provisioning
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.provision_user_workspace(
  p_user_id UUID,
  p_display_name TEXT DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Karachi'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_workspace_id UUID;
  v_clean_tz TEXT;
  v_clean_name TEXT;
BEGIN
  -- Ensure profile exists (idempotent)
  v_clean_tz := COALESCE(NULLIF(trim(p_timezone), ''), 'Asia/Karachi');
  v_clean_name := NULLIF(trim(COALESCE(p_display_name, '')), '');

  INSERT INTO public.profiles (id, display_name, timezone)
  VALUES (p_user_id, v_clean_name, v_clean_tz)
  ON CONFLICT (id) DO NOTHING;

  -- Check if user already has an active personal workspace
  SELECT w.id INTO v_workspace_id
  FROM public.workspaces w
  INNER JOIN public.workspace_members wm ON wm.workspace_id = w.id
  WHERE wm.user_id = p_user_id
    AND w.type = 'personal'
    AND wm.status = 'active'
  ORDER BY w.created_at ASC
  LIMIT 1;

  IF v_workspace_id IS NOT NULL THEN
    RETURN v_workspace_id;
  END IF;

  -- Create private personal workspace
  INSERT INTO public.workspaces (name, type, created_by)
  VALUES (
    COALESCE(v_clean_name || '''s LifeOS', 'My Personal LifeOS'),
    'personal',
    p_user_id
  )
  RETURNING id INTO v_workspace_id;

  -- Grant owner membership
  INSERT INTO public.workspace_members (workspace_id, user_id, role, status)
  VALUES (v_workspace_id, p_user_id, 'owner', 'active')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  -- Seed editable default life categories
  INSERT INTO public.life_categories (workspace_id, name, icon, color, sort_order)
  VALUES
    (v_workspace_id, 'Career and income', 'briefcase', '#10b981', 1),
    (v_workspace_id, 'AI engineering and learning', 'cpu', '#06b6d4', 2),
    (v_workspace_id, 'Financial independence', 'wallet', '#22c55e', 3),
    (v_workspace_id, 'Discipline and productivity', 'target', '#14b8a6', 4),
    (v_workspace_id, 'Health and fitness', 'heart-pulse', '#34d399', 5),
    (v_workspace_id, 'Personal life and family', 'users', '#38bdf8', 6),
    (v_workspace_id, 'Travel and experiences', 'compass', '#2dd4bf', 7),
    (v_workspace_id, 'Business and entrepreneurship', 'rocket', '#0ea5e9', 8);

  RETURN v_workspace_id;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_user_workspace(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.provision_user_workspace(UUID, TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.provision_user_workspace(UUID, TEXT, TEXT) FROM authenticated;

-- Trigger on auth.users creation
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.provision_user_workspace(
    NEW.id,
    NEW.raw_user_meta_data ->> 'display_name',
    COALESCE(NEW.raw_user_meta_data ->> 'timezone', 'Asia/Karachi')
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Safe callable wrapper for authenticated users whose trigger may not have fired
-- (uses auth.uid() ONLY — never accepts another user's ID).
CREATE OR REPLACE FUNCTION public.ensure_my_workspace()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID;
  v_name TEXT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT display_name INTO v_name FROM public.profiles WHERE id = v_uid;
  RETURN public.provision_user_workspace(v_uid, v_name, 'Asia/Karachi');
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_my_workspace() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_my_workspace() TO authenticated;
