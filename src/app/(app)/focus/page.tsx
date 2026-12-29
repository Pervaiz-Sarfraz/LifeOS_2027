import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { FocusClient } from "./focus-client";
import type { FocusSession, Goal, Task } from "@/types/database";

export const metadata = { title: "Focus Room" };

export default async function FocusPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Focus Room" description="Deep work timer backed by server timestamps." />
        <SupabaseSetupBanner moduleName="Focus Room" />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: sessions }, { data: tasks }, { data: goals }] = supabase
    ? await Promise.all([
        supabase
          .from("focus_sessions")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("started_at", { ascending: false })
          .limit(30),
        supabase
          .from("tasks")
          .select("id, title")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .neq("status", "completed")
          .limit(50),
        supabase
          .from("goals")
          .select("id, title")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .limit(30),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const allSessions = (sessions ?? []) as FocusSession[];
  const activeSession =
    allSessions.find((s) => s.status === "running" || s.status === "paused") ?? null;
  const history = allSessions.filter((s) => s.status === "completed");

  return (
    <div>
      <PageHeader
        title="Focus Room"
        description="Start, pause, resume, and recover deep work sessions across refreshes."
      />
      <FocusClient
        activeSession={activeSession}
        history={history}
        tasks={(tasks ?? []) as Pick<Task, "id" | "title">[]}
        goals={(goals ?? []) as Pick<Goal, "id" | "title">[]}
      />
    </div>
  );
}
