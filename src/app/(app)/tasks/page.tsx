import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { TasksClient } from "./tasks-client";
import type { Goal, Task } from "@/types/database";

export const metadata = { title: "Tasks" };

export default async function TasksPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Tasks" description="Manage your daily actions, priorities, and deadlines." />
        <SupabaseSetupBanner moduleName="Tasks" />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: tasks }, { data: goals }] = supabase
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("goals")
          .select("id, title")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <div>
      <PageHeader
        title="Tasks"
        description="Track Today, Upcoming, Overdue, and Completed tasks."
      />
      <TasksClient
        initialTasks={(tasks ?? []) as Task[]}
        goals={(goals ?? []) as Pick<Goal, "id" | "title">[]}
        timezone={ctx.timezone}
      />
    </div>
  );
}
