import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDuration } from "@/lib/utils";
import { AnalyticsCharts } from "./analytics-charts";
import type { ActivityEntry, Goal, HabitLog, LifeCategory, Task } from "@/types/database";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  const ctx = await requirePageWorkspaceContext();
  if (!ctx) {
    return (
      <div>
        <PageHeader title="Analytics" description="Real reporting based on persisted records—no universal life scores." />
        <SupabaseSetupBanner moduleName="Analytics" />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: activities }, { data: tasks }, { data: habitLogs }, { data: goals }, { data: categories }] =
    supabase
      ? await Promise.all([
          supabase.from("activity_entries").select("*").eq("workspace_id", ctx.workspaceId).eq("status", "completed"),
          supabase.from("tasks").select("*").eq("workspace_id", ctx.workspaceId).is("archived_at", null),
          supabase.from("habit_logs").select("*").eq("workspace_id", ctx.workspaceId).eq("completed", true),
          supabase.from("goals").select("*").eq("workspace_id", ctx.workspaceId).is("archived_at", null),
          supabase.from("life_categories").select("*").eq("workspace_id", ctx.workspaceId).is("archived_at", null),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const acts = (activities ?? []) as ActivityEntry[];
  const tks = (tasks ?? []) as Task[];
  const hLogs = (habitLogs ?? []) as HabitLog[];
  const gls = (goals ?? []) as Goal[];
  const cats = (categories ?? []) as LifeCategory[];

  const totalMinutes = acts.reduce((s, a) => s + (a.duration_minutes ?? 0), 0);
  const completedTasks = tks.filter((t) => t.status === "completed").length;
  const taskRate = tks.length > 0 ? Math.round((completedTasks / tks.length) * 100) : 0;

  const byTypeMap = new Map<string, number>();
  for (const a of acts) {
    byTypeMap.set(a.activity_type, (byTypeMap.get(a.activity_type) ?? 0) + (a.duration_minutes ?? 0));
  }
  const activityByType = Array.from(byTypeMap.entries()).map(([name, minutes]) => ({ name, minutes }));

  const catMap = new Map<string, number>();
  for (const g of gls) {
    const label = cats.find((c) => c.id === g.category_id)?.name ?? "Uncategorized";
    catMap.set(label, (catMap.get(label) ?? 0) + 1);
  }
  const categoryDistribution = Array.from(catMap.entries()).map(([name, goals]) => ({
    name: name.length > 14 ? name.slice(0, 14) + "…" : name,
    goals,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Honest progress metrics derived solely from your saved records."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Logged Activity Time</p><p className="mt-1 text-2xl font-semibold text-white">{formatDuration(totalMinutes)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Task Completion Rate</p><p className="mt-1 text-2xl font-semibold text-emerald-400">{taskRate}%</p><p className="text-[11px] text-slate-500">{completedTasks}/{tks.length} tasks</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Habit Check-Offs</p><p className="mt-1 text-2xl font-semibold text-teal-400">{hLogs.length}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-400">Active Goals</p><p className="mt-1 text-2xl font-semibold text-white">{gls.length}</p></CardContent></Card>
      </div>

      <AnalyticsCharts activityByType={activityByType} categoryDistribution={categoryDistribution} />
    </div>
  );
}
