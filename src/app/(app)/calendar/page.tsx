import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isGoogleCalendarConfigured } from "@/lib/env";
import { CalendarClient } from "./calendar-client";
import type { CalendarEvent, Task } from "@/types/database";

export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Calendar" description="Built-in planner calendar and optional Google Calendar boundary." />
        <SupabaseSetupBanner moduleName="Calendar" />
      </div>
    );
  }
  const supabase = await createClient();
  const [{ data: events }, { data: tasks }] = supabase
    ? await Promise.all([
        supabase.from("calendar_events").select("*").eq("workspace_id", ctx.workspaceId).order("starts_at", { ascending: true }).limit(50),
        supabase.from("tasks").select("id, title, due_at, status").eq("workspace_id", ctx.workspaceId).is("archived_at", null).not("due_at", "is", null).order("due_at", { ascending: true }).limit(50),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <div>
      <PageHeader title="Calendar" description="View scheduled events and task deadlines." />
      <CalendarClient
        events={(events ?? []) as CalendarEvent[]}
        tasks={(tasks ?? []) as Pick<Task, "id" | "title" | "due_at" | "status">[]}
        googleConfigured={isGoogleCalendarConfigured()}
      />
    </div>
  );
}
