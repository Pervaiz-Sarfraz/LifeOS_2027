import Link from "next/link";
import {
  CheckSquare,
  Flame,
  Timer,
  Target,
  Plus,
  Sparkles,
  BookOpen,
  Sun,
  ArrowRight,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, ProgressBar } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, SupabaseSetupBanner } from "@/components/ui/empty-state";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  calculateFocusElapsedSeconds,
  calculateGoalProgress,
  formatLocalDate,
  getLocalDateString,
  isHabitScheduledOnDate,
} from "@/lib/date-utils";
import { formatDuration } from "@/lib/utils";
import type { ActivityEntry, FocusSession, Goal, Habit, HabitLog, Milestone, Task } from "@/types/database";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const ctx = await requirePageWorkspaceContext();

  if (!ctx) {
    return (
      <div>
        <PageHeader
          title="Dashboard"
          description="Your daily command center — all metrics come from real saved records."
        />
        <SupabaseSetupBanner moduleName="Dashboard" />
      </div>
    );
  }

  const supabase = await createClient();
  const todayStr = getLocalDateString(new Date(), ctx.timezone);

  const [
    { data: tasksData },
    { data: goalsData },
    { data: milestonesData },
    { data: habitsData },
    { data: habitLogsData },
    { data: activitiesData },
    { data: focusData },
  ] = supabase
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("goals")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .eq("status", "active")
          .is("archived_at", null)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("milestones")
          .select("*")
          .eq("workspace_id", ctx.workspaceId),
        supabase
          .from("habits")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .eq("is_active", true)
          .is("archived_at", null),
        supabase
          .from("habit_logs")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .eq("log_date", todayStr),
        supabase
          .from("activity_entries")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("created_at", { ascending: false })
          .limit(6),
        supabase
          .from("focus_sessions")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("started_at", { ascending: false })
          .limit(50),
      ])
    : Array(7).fill({ data: [] });

  const tasks = (tasksData ?? []) as Task[];
  const goals = (goalsData ?? []) as Goal[];
  const milestones = (milestonesData ?? []) as Milestone[];
  const habits = (habitsData ?? []) as Habit[];
  const habitLogs = (habitLogsData ?? []) as HabitLog[];
  const activities = (activitiesData ?? []) as ActivityEntry[];
  const focusSessions = (focusData ?? []) as FocusSession[];

  const completedTasks = tasks.filter((t) => t.status === "completed");
  const openTasks = tasks.filter((t) => t.status === "todo" || t.status === "in_progress");
  const todayPriorities = openTasks
    .filter((t) => t.is_today_priority || t.priority === "critical" || t.priority === "high")
    .slice(0, 3);

  const scheduledToday = habits.filter((h) => isHabitScheduledOnDate(h.frequency, todayStr));
  const completedHabitIds = new Set(habitLogs.filter((l) => l.completed).map((l) => l.habit_id));
  const habitsDoneCount = scheduledToday.filter((h) => completedHabitIds.has(h.id)).length;

  const focusMinutesToday = focusSessions
    .filter((s) => getLocalDateString(new Date(s.started_at), ctx.timezone) === todayStr)
    .reduce((sum, s) => sum + Math.round(calculateFocusElapsedSeconds(s) / 60), 0);

  const upcomingDeadlines = openTasks
    .filter((t) => t.due_at)
    .sort((a, b) => new Date(a.due_at!).getTime() - new Date(b.due_at!).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${ctx.profile.display_name || "there"}`}
        description={`${formatLocalDate(new Date(), "EEEE, MMMM d, yyyy", ctx.timezone)} · ${ctx.timezone}`}
        actions={
          <>
            <Button asChild size="sm" variant="outline">
              <Link href="/focus">
                <Timer className="h-3.5 w-3.5" /> Start Focus
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/journal">
                <BookOpen className="h-3.5 w-3.5" /> Journal
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/ai-tracker">
                <Sparkles className="h-3.5 w-3.5" /> Quick Capture
              </Link>
            </Button>
          </>
        }
      />

      {/* Top stats derived strictly from persisted DB records */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tasks completed</span>
              <CheckSquare className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              {completedTasks.length}
              <span className="ml-1 text-sm font-normal text-slate-500">
                / {tasks.length}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">{openTasks.length} outstanding</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Habits today</span>
              <Flame className="h-4 w-4 text-teal-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              {habitsDoneCount}
              <span className="ml-1 text-sm font-normal text-slate-500">
                / {scheduledToday.length}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {scheduledToday.length === 0 ? "No habits scheduled" : `${Math.round((habitsDoneCount / scheduledToday.length) * 100)}% complete`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Focus time today</span>
              <Timer className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              {formatDuration(focusMinutesToday)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Server-timestamped</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active goals</span>
              <Target className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">{goals.length}</p>
            <p className="mt-1 text-xs text-slate-500">{milestones.length} milestones tracked</p>
          </CardContent>
        </Card>
      </div>

      {/* Main content grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Today's priorities */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Today&apos;s Priorities</CardTitle>
              <CardDescription>Top focus tasks from your active list</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tasks">
                All tasks <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {todayPriorities.length === 0 ? (
              <EmptyState
                icon={Sun}
                title="No priority tasks yet"
                description="Add a task and mark it as a today priority or high urgency."
                actionLabel="Add task"
                actionHref="/tasks"
              />
            ) : (
              todayPriorities.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{task.title}</p>
                    {task.due_at ? (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        Due {formatLocalDate(task.due_at, "MMM d", ctx.timezone)}
                      </p>
                    ) : null}
                  </div>
                  <Badge variant={task.priority === "critical" ? "rose" : task.priority === "high" ? "amber" : "default"}>
                    {task.priority}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Quick actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Jump straight into daily capture</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {[
              { href: "/tasks", label: "Add task", icon: Plus },
              { href: "/my-day", label: "Log activity", icon: Sun },
              { href: "/focus", label: "Start focus session", icon: Timer },
              { href: "/habits", label: "Check off habits", icon: Flame },
              { href: "/journal", label: "Daily reflection", icon: BookOpen },
              { href: "/ai-tracker", label: "AI activity capture", icon: Sparkles },
            ].map((q) => {
              const Icon = q.icon;
              return (
                <Link
                  key={q.href}
                  href={q.href}
                  className="flex items-center gap-3 rounded-lg border border-slate-800/90 bg-slate-900/40 px-3 py-2.5 text-sm text-slate-200 transition-colors hover:border-emerald-500/40 hover:bg-slate-800/60"
                >
                  <Icon className="h-4 w-4 text-emerald-400" />
                  <span>{q.label}</span>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Bottom grid: Goal Progress, Recent Activities, Upcoming Deadlines */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Goal Progress</CardTitle>
              <CardDescription>Calculated from milestones/values</CardDescription>
            </div>
            <Link href="/goals" className="text-xs text-emerald-400 hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {goals.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No active goals"
                description="Create your first goal to track milestones."
                actionLabel="Create goal"
                actionHref="/goals"
              />
            ) : (
              goals.slice(0, 4).map((g) => {
                const gm = milestones.filter((m) => m.goal_id === g.id);
                const pct = calculateGoalProgress(g, gm);
                return (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-slate-200">{g.title}</span>
                      <span className="text-emerald-400">{pct}%</span>
                    </div>
                    <ProgressBar value={pct} />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest recorded entries</CardDescription>
            </div>
            <Link href="/my-day" className="text-xs text-emerald-400 hover:underline">
              Timeline
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {activities.length === 0 ? (
              <EmptyState
                icon={Sun}
                title="No activities recorded"
                description="Log what you accomplished today in My Day or AI Tracker."
                actionLabel="Log activity"
                actionHref="/my-day"
              />
            ) : (
              activities.map((a) => (
                <div key={a.id} className="flex items-center justify-between border-b border-slate-800/70 pb-2 text-xs last:border-0 last:pb-0">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-200">{a.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {a.activity_date} · {a.activity_type}
                    </p>
                  </div>
                  <Badge variant={a.status === "completed" ? "default" : "secondary"}>
                    {a.duration_minutes ? formatDuration(a.duration_minutes) : a.status}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Deadlines</CardTitle>
              <CardDescription>Scheduled open tasks</CardDescription>
            </div>
            <Link href="/tasks" className="text-xs text-emerald-400 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingDeadlines.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No upcoming deadlines"
                description="Assign due dates to tasks to see them here."
                actionLabel="Open tasks"
                actionHref="/tasks"
              />
            ) : (
              upcomingDeadlines.map((t) => (
                <div key={t.id} className="flex items-center justify-between border-b border-slate-800/70 pb-2 text-xs last:border-0 last:pb-0">
                  <span className="truncate font-medium text-slate-200">{t.title}</span>
                  <span className="ml-2 shrink-0 text-[11px] text-slate-400">
                    {formatLocalDate(t.due_at!, "MMM d", ctx.timezone)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
