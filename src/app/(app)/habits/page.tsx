import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getLocalDateString } from "@/lib/date-utils";
import { HabitsClient } from "./habits-client";
import type { Habit, HabitLog, LifeCategory } from "@/types/database";

export const metadata = { title: "Habits" };

export default async function HabitsPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Habits" description="Build consistency with truthful recurrence-aware streaks." />
        <SupabaseSetupBanner moduleName="Habits" />
      </div>
    );
  }

  const supabase = await createClient();
  const todayStr = getLocalDateString(new Date(), ctx.timezone);

  const [{ data: habits }, { data: logs }, { data: categories }] = supabase
    ? await Promise.all([
        supabase
          .from("habits")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("habit_logs")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("log_date", { ascending: false })
          .limit(500),
        supabase
          .from("life_categories")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("sort_order", { ascending: true }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <div>
      <PageHeader
        title="Habits"
        description={`Date in ${ctx.timezone}: ${todayStr}`}
      />
      <HabitsClient
        habits={(habits ?? []) as Habit[]}
        logs={(logs ?? []) as HabitLog[]}
        categories={(categories ?? []) as LifeCategory[]}
        todayStr={todayStr}
      />
    </div>
  );
}
