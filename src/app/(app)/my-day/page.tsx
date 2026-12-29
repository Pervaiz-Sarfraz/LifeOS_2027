import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatLocalDate, getLocalDateString } from "@/lib/date-utils";
import { MyDayClient } from "./my-day-client";
import type { ActivityEntry, Goal } from "@/types/database";

export const metadata = { title: "My Day" };

export default async function MyDayPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="My Day" description="Your daily activity timeline." />
        <SupabaseSetupBanner moduleName="My Day" />
      </div>
    );
  }

  const supabase = await createClient();
  const todayStr = getLocalDateString(new Date(), ctx.timezone);

  const [{ data: activities }, { data: goals }] = supabase
    ? await Promise.all([
        supabase
          .from("activity_entries")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .eq("activity_date", todayStr)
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
        title="My Day"
        description={`${formatLocalDate(new Date(), "EEEE, MMMM d, yyyy", ctx.timezone)} · ${ctx.timezone}`}
      />
      <MyDayClient
        activities={(activities ?? []) as ActivityEntry[]}
        goals={(goals ?? []) as Pick<Goal, "id" | "title">[]}
        selectedDate={todayStr}
      />
    </div>
  );
}
