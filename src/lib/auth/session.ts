import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, safeTimezone } from "@/lib/date-utils";
import type { Profile, Workspace } from "@/types/database";

export interface WorkspaceContext {
  userId: string;
  email: string | null;
  workspaceId: string;
  workspace: Workspace;
  profile: Profile;
  timezone: string;
}

/**
 * Resolves the authenticated user and their active personal workspace.
 * Returns null if Supabase is unconfigured or user is not signed in.
 * NEVER accepts a client-supplied workspace_id or user_id.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  // Fetch active membership (most recent / first personal workspace)
  const { data: memberships } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: true })
    .limit(1);

  let workspaceId = memberships?.[0]?.workspace_id as string | undefined;

  // Fallback idempotent provisioning via SECURITY DEFINER RPC using auth.uid()
  if (!workspaceId) {
    const { data: provisionedId } = await supabase.rpc("ensure_my_workspace");
    if (typeof provisionedId === "string" && provisionedId.length > 0) {
      workspaceId = provisionedId;
    }
  }

  if (!workspaceId) return null;

  const [{ data: workspace }, { data: profile }] = await Promise.all([
    supabase.from("workspaces").select("*").eq("id", workspaceId).single(),
    supabase.from("profiles").select("*").eq("id", user.id).single(),
  ]);

  if (!workspace) return null;

  const safeProfile: Profile = profile ?? {
    id: user.id,
    display_name: (user.user_metadata?.display_name as string | undefined) ?? null,
    timezone: DEFAULT_TIMEZONE,
    avatar_path: null,
    onboarding_completed: false,
    selected_categories: [],
    ai_enabled: false,
    ai_include_journal: false,
    ai_include_finance: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    userId: user.id,
    email: user.email ?? null,
    workspaceId: workspace.id,
    workspace: workspace as Workspace,
    profile: safeProfile,
    timezone: safeTimezone(safeProfile.timezone),
  };
}

/**
 * For protected Server Components. Redirects to /login when unauthenticated,
 * or returns null when Supabase is not yet configured (so the UI can display
 * an honest setup state).
 */
export async function requirePageWorkspaceContext(): Promise<WorkspaceContext | null> {
  if (!isSupabaseConfigured()) return null;
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}
