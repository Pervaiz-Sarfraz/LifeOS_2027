import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isGoogleCalendarConfigured } from "@/lib/env";
import { isTokenEncryptionConfigured } from "@/lib/security/crypto";
import { CalendarClient } from "./calendar-client";
import type { CalendarEvent, Task } from "@/types/database";

export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Calendar" description="Built-in planner calendar and optional Google Calendar sync." />
        <SupabaseSetupBanner moduleName="Calendar" />
      </div>
    );
  }
  const supabase = await createClient();
  const [{ data: events }, { data: tasks }, { data: connection }] = supabase
    ? await Promise.all([
        supabase
          .from("calendar_events")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("starts_at", { ascending: true })
          .limit(100),
        supabase
          .from("tasks")
          .select("id, title, due_at, status")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .not("due_at", "is", null)
          .order("due_at", { ascending: true })
          .limit(50),
        // SECURITY: Only read token_reference on the server to verify non-empty presence;
        // NEVER pass token_reference to the client component.
        supabase
          .from("calendar_connections")
          .select("status, external_account_email, last_synced_at, token_reference")
          .eq("workspace_id", ctx.workspaceId)
          .eq("provider", "google")
          .maybeSingle(),
      ])
    : [{ data: [] }, { data: [] }, { data: null }];

  return (
    <div>
      <PageHeader
        title="Calendar"
        description="Manage internal LifeOS events, task deadlines, and optional Google Calendar sync."
      />
      <CalendarClient
        events={(events ?? []) as CalendarEvent[]}
        tasks={(tasks ?? []) as Pick<Task, "id" | "title" | "due_at" | "status">[]}
        googleConfigured={isGoogleCalendarConfigured()}
        encryptionConfigured={isTokenEncryptionConfigured()}
        googleConnection={
          connection
            ? {
                status:
                  connection.status === "connected" && !connection.token_reference
                    ? "error"
                    : (connection.status as "disconnected" | "connected" | "error"),
                email: connection.external_account_email ?? null,
                lastSyncedAt: connection.last_synced_at ?? null,
              }
            : null
        }
      />
    </div>
  );
}
