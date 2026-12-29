import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLocalDateString } from "@/lib/date-utils";
import { JournalClient } from "./journal-client";
import type { DailyLog, JournalEntry } from "@/types/database";

export const metadata = { title: "Journal" };

export default async function JournalPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Journal & Daily Reflection" description="Private space for thoughts, mood, and energy." />
        <SupabaseSetupBanner moduleName="Journal" />
      </div>
    );
  }

  const supabase = await createClient();
  const todayStr = getLocalDateString(new Date(), ctx.timezone);

  const [{ data: entries }, { data: dailyLog }] = supabase
    ? await Promise.all([
        supabase
          .from("journal_entries")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("entry_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("daily_logs")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .eq("log_date", todayStr)
          .maybeSingle(),
      ])
    : [{ data: [] }, { data: null }];

  return (
    <div>
      <PageHeader
        title="Journal & Daily Reflection"
        description="Private entries and check-ins excluded from AI by default."
      />
      <JournalClient
        entries={(entries ?? []) as JournalEntry[]}
        todayLog={(dailyLog as DailyLog | null) ?? null}
        todayStr={todayStr}
      />
    </div>
  );
}
