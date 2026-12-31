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
  Mic,
} from "lucide-react";
import { SupabaseSetupBanner } from "@/components/ui/empty-state";
import { SolarCard } from "@/components/ui/solar-card";
import { GoalMountainArt } from "@/components/ui/horizon-banner";
import { MoodSkyBanner } from "@/components/dashboard/mood-sky-banner";
import { BodyMindStrip } from "@/components/dashboard/body-mind-strip";
import { DayOrbitWidget } from "@/components/dashboard/day-orbit-widget";
import {
  DashboardGoalsList,
  DashboardInsightCards,
  type GoalPreviewItem,
  type InsightCardItem,
} from "@/components/dashboard/dashboard-cards";
import { requirePageWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  calculateFocusElapsedSeconds,
  calculateGoalProgress,
  formatLocalDate,
  getLocalDateString,
  isLowSelfRating,
  isHabitScheduledOnDate,
} from "@/lib/date-utils";
import { formatDuration } from "@/lib/utils";
import type {
  ActivityEntry,
  DailyLog,
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Task,
} from "@/types/database";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const ctx = await requirePageWorkspaceContext();

  if (!ctx) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-2xl font-medium tracking-tight text-[#f3f5f0]">
            Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#9da698]">
            Your daily command center — all metrics come from real saved records.
          </p>
        </div>
        <SupabaseSetupBanner moduleName="Dashboard" />
      </div>
    );
  }

  const supabase = await createClient();
  const todayStr = getLocalDateString(new Date(), ctx.timezone);

  const [
    { data: openTasksData, count: openTaskCount },
    { data: goalsData, count: activeGoalCount },
    { data: milestonesData },
    { data: habitsData },
    { data: habitLogsData },
    { data: activitiesData },
    { data: focusData },
    { data: dailyLogsData },
    { count: totalTaskCount },
    { count: completedTaskCount },
  ] = supabase
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("id, title, status, due_at, is_today_priority, priority", { count: "exact" })
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .in("status", ["todo", "in_progress"])
          .order("created_at", { ascending: false }),
        supabase
          .from("goals")
          .select("*", { count: "exact" })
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
        supabase
          .from("daily_logs")
          .select("*")
          .eq("workspace_id", ctx.workspaceId)
          .order("log_date", { ascending: false })
          .limit(7),
        supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null),
        supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .eq("status", "completed"),
      ])
    : Array(10).fill({ data: [], count: 0 });

  const openTasks = (openTasksData ?? []) as Pick<
    Task,
    "id" | "title" | "status" | "due_at" | "is_today_priority" | "priority"
  >[];
  const goals = (goalsData ?? []) as Goal[];
  const milestones = (milestonesData ?? []) as Milestone[];
  const habits = (habitsData ?? []) as Habit[];
  const habitLogs = (habitLogsData ?? []) as HabitLog[];
  const activities = (activitiesData ?? []) as ActivityEntry[];
  const focusSessions = (focusData ?? []) as FocusSession[];
  const dailyLogs = (dailyLogsData ?? []) as DailyLog[];

  const completedTasksCount = completedTaskCount ?? 0;
  const totalTasksCount = totalTaskCount ?? 0;
  const openTasksCount = openTaskCount ?? 0;
  const activeGoalsCount = activeGoalCount ?? 0;
  const overdueTasks = openTasks.filter(
    (t) => t.due_at && getLocalDateString(new Date(t.due_at), ctx.timezone) < todayStr
  );
  const todayPriorities = openTasks
    .filter((t) => t.is_today_priority || t.priority === "critical" || t.priority === "high")
    .slice(0, 3);

  const scheduledToday = habits.filter((h) => isHabitScheduledOnDate(h.frequency, todayStr));
  const completedHabitIds = new Set(habitLogs.filter((l) => l.completed).map((l) => l.habit_id));
  const habitsDoneCount = scheduledToday.filter((h) => completedHabitIds.has(h.id)).length;
  const uncompletedHabitsToday = scheduledToday.filter((h) => !completedHabitIds.has(h.id));

  const focusMinutesToday = focusSessions
    .filter((s) => getLocalDateString(new Date(s.started_at), ctx.timezone) === todayStr)
    .reduce((sum, s) => sum + Math.round(calculateFocusElapsedSeconds(s) / 60), 0);

  const upcomingDeadlines = openTasks
    .filter((t) => t.due_at)
    .sort((a, b) => new Date(a.due_at!).getTime() - new Date(b.due_at!).getTime())
    .slice(0, 5);

  const taskCompletionRatio =
    totalTasksCount > 0 ? completedTasksCount / totalTasksCount : 0;
  const habitCompletionRatio =
    scheduledToday.length > 0 ? habitsDoneCount / scheduledToday.length : 0;

  const completedMilestonesCount = milestones.filter((m) => m.status === "completed").length;
  const recentWinsCount = dailyLogs.filter(
    (l) => l.what_went_well && l.what_went_well.trim().length > 0
  ).length;
  const latestEnergyLog = dailyLogs.find((l) => l.energy_score !== null);
  const latestMoodLog = dailyLogs.find((l) => l.mood_score !== null);
  const recentDifficulties = dailyLogs
    .filter((l) => l.what_was_difficult && l.what_was_difficult.trim().length > 0)
    .slice(0, 3);

  const lackingDetails: string[] = [];
  if (overdueTasks.length > 0) {
    lackingDetails.push(
      `${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"} need attention`
    );
  }
  if (uncompletedHabitsToday.length > 0) {
    lackingDetails.push(
      `${uncompletedHabitsToday.length} habit${uncompletedHabitsToday.length === 1 ? "" : "s"} still unchecked today`
    );
  }
  if (focusMinutesToday === 0) lackingDetails.push("No focus session recorded yet today");
  if (activeGoalsCount === 0) lackingDetails.push("No active goals defined yet");

  const improveDetails: string[] = [];
  if (overdueTasks[0]) improveDetails.push(`Resolve overdue task: "${overdueTasks[0].title}"`);
  else if (todayPriorities[0]) improveDetails.push(`Complete priority: "${todayPriorities[0].title}"`);
  if (uncompletedHabitsToday[0]) improveDetails.push(`Check off habit: "${uncompletedHabitsToday[0].title}"`);
  if (focusMinutesToday < 25) improveDetails.push("Start a 25-minute deep focus block");
  if (!latestEnergyLog) improveDetails.push("Record today's mood & energy check-in in Journal");

  const energyDetails: string[] = [];
  if (overdueTasks.length >= 2) {
    energyDetails.push(`${overdueTasks.length} overdue tasks adding background drag`);
  }
  if (latestEnergyLog && isLowSelfRating(latestEnergyLog.energy_score)) {
    energyDetails.push(`Low reported energy (${latestEnergyLog.energy_score}/5 on ${latestEnergyLog.log_date})`);
  }
  if (latestMoodLog && isLowSelfRating(latestMoodLog.mood_score)) {
    energyDetails.push(`Lower mood check-in (${latestMoodLog.mood_score}/5 on ${latestMoodLog.log_date})`);
  }
  if (uncompletedHabitsToday.length >= 2) {
    energyDetails.push(`${uncompletedHabitsToday.length} scheduled habits left incomplete today`);
  }
  for (const diff of recentDifficulties) {
    if (diff.what_was_difficult) energyDetails.push(diff.what_was_difficult);
  }

  const achievementDetails: string[] = [
    `${completedTasksCount} task${completedTasksCount === 1 ? "" : "s"} completed`,
    `${habitsDoneCount} of ${scheduledToday.length} habits checked off today`,
    `${completedMilestonesCount} goal milestone${completedMilestonesCount === 1 ? "" : "s"} reached`,
    `${formatDuration(focusMinutesToday)} focus time logged today`,
    `${recentWinsCount} recent daily win${recentWinsCount === 1 ? "" : "s"} recorded`,
  ];

  const insightCards: InsightCardItem[] = [
    {
      id: "lacking",
      eyebrow: "Gap Radar",
      title: "What I'm lacking",
      summary: lackingDetails[0] ?? "No overdue tasks or missed habits.",
      variant: "coral",
      icon: "lacking",
      metricLabel: `${lackingDetails.length}`,
      details: lackingDetails,
      emptyMessage: "All clear today — no overdue tasks or unchecked habits detected.",
      actionLabel: "Review tasks",
      actionHref: "/tasks",
    },
    {
      id: "improve",
      eyebrow: "Next Steps",
      title: "How to improve",
      summary: improveDetails[0] ?? "Strong pace — plan tomorrow.",
      variant: "solar",
      icon: "improve",
      metricLabel: `${improveDetails.length}`,
      details: improveDetails,
      emptyMessage: "Great momentum today. Use My Day to plan tomorrow smoothly.",
      actionLabel: "Open My Day",
      actionHref: "/my-day",
    },
    {
      id: "energy",
      eyebrow: "Well-Being",
      title: "Energy drainers",
      summary:
        energyDetails[0] ??
        (latestEnergyLog
          ? `Energy ${latestEnergyLog.energy_score}/5 reported`
          : "Log check-in to detect drainers."),
      variant: "water",
      icon: "energy",
      metricLabel: `${energyDetails.length}`,
      details: energyDetails,
      emptyMessage: latestEnergyLog
        ? `Your latest reported energy is ${latestEnergyLog.energy_score}/5 with no drainers flagged.`
        : "Record your mood and energy in Journal so LifeOS can surface real drainers.",
      actionLabel: "Log check-in",
      actionHref: "/journal",
    },
    {
      id: "achievements",
      eyebrow: "Earned Momentum",
      title: "Achievements",
      summary: `${completedTasksCount} tasks · ${completedMilestonesCount} milestones`,
      variant: "emerald",
      icon: "achievements",
      metricLabel: `${completedTasksCount}`,
      details: achievementDetails,
      emptyMessage: "Complete your first task or habit to start recording wins.",
      actionLabel: "View reviews",
      actionHref: "/reviews",
    },
  ];

  const goalPreviews: GoalPreviewItem[] = goals.slice(0, 4).map((g, i) => {
    const gm = milestones.filter((m) => m.goal_id === g.id);
    return {
      id: g.id,
      title: g.title,
      description: g.description,
      progress: calculateGoalProgress(g, gm),
      completedMilestones: gm.filter((m) => m.status === "completed").length,
      totalMilestones: gm.length,
      priority: g.priority,
      targetDate: g.target_date,
      color: i % 3 === 0 ? "#c7f042" : i % 3 === 1 ? "#58b89a" : "#6ec1dc",
    };
  });

  return (
    <div className="space-y-5">
      {/* Interactive Mood Sky Horizon Hero */}
      <MoodSkyBanner
        greetingName={ctx.profile.display_name || "there"}
        dateLabel={formatLocalDate(new Date(), "EEEE, MMMM d, yyyy", ctx.timezone)}
        timezone={ctx.timezone}
        storageKey={`lifeos-mood-sky-${ctx.workspaceId}-${todayStr}`}
      />

      {/* Highlighted Voice-First AI Command Banner */}
      <SolarCard variant="solar" className="border-[#c7f042]/30 bg-gradient-to-r from-[#1a1f15] via-[#141714] to-[#141614] p-4">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c7f042] text-[#0c0e09]">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#c7f042]">
                <Sparkles className="h-3.5 w-3.5" /> Voice-First AI Life Manager
              </p>
              <p className="text-xs text-[#c6cec2]">
                Tell LifeOS what you accomplished today — review editable drafts before saving.
              </p>
            </div>
          </div>
          <Link
            href="/ai-tracker"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#c7f042] px-4 text-xs font-semibold text-[#0c0e09] hover:bg-[#d4f760]"
          >
            Open AI Tracker <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </SolarCard>

      {/* Compact KPI strip preserving exact test labels */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SolarCard variant="emerald" delayMs={30} className="p-4">
          <div className="flex items-center justify-between text-[11px] text-[#9da698]">
            <span>Tasks completed</span>
            <CheckSquare className="h-3.5 w-3.5 text-[#58b89a]" />
          </div>
          <p className="mt-1.5 font-display text-xl font-medium tabular-nums text-[#f8faf7]">
            {completedTasksCount}
            <span className="ml-1 text-xs text-[#778073]">/ {totalTasksCount}</span>
          </p>
          <p className="text-[11px] text-[#778073]">{openTasksCount} outstanding</p>
        </SolarCard>

        <SolarCard variant="solar" delayMs={65} className="p-4">
          <div className="flex items-center justify-between text-[11px] text-[#9da698]">
            <span>Habits today</span>
            <Flame className="h-3.5 w-3.5 text-[#c7f042]" />
          </div>
          <p className="mt-1.5 font-display text-xl font-medium tabular-nums text-[#f8faf7]">
            {habitsDoneCount}
            <span className="ml-1 text-xs text-[#778073]">/ {scheduledToday.length}</span>
          </p>
          <p className="text-[11px] text-[#778073]">
            {scheduledToday.length === 0
              ? "No habits scheduled"
              : `${Math.round(habitCompletionRatio * 100)}% complete`}
          </p>
        </SolarCard>

        <SolarCard variant="water" delayMs={100} className="p-4">
          <div className="flex items-center justify-between text-[11px] text-[#9da698]">
            <span>Focus time today</span>
            <Timer className="h-3.5 w-3.5 text-[#6ec1dc]" />
          </div>
          <p className="mt-1.5 font-display text-xl font-medium tabular-nums text-[#f8faf7]">
            {formatDuration(focusMinutesToday)}
          </p>
          <p className="text-[11px] text-[#778073]">Server-timestamped</p>
        </SolarCard>

        <SolarCard variant="emerald" delayMs={135} className="p-4">
          <div className="flex items-center justify-between text-[11px] text-[#9da698]">
            <span>Active goals</span>
            <Target className="h-3.5 w-3.5 text-[#c7f042]" />
          </div>
          <p className="mt-1.5 font-display text-xl font-medium tabular-nums text-[#f8faf7]">
            {activeGoalsCount}
          </p>
          <p className="text-[11px] text-[#778073]">{milestones.length} milestones tracked</p>
        </SolarCard>
      </div>

      {/* Compact clickable Self-Awareness cards */}
      <DashboardInsightCards items={insightCards} />

      {/* Interactive Body & Mind 4-Card Strip (Water, Sleep, Training, Reading) */}
      <BodyMindStrip storageKey={`lifeos-body-mind-${ctx.workspaceId}-${todayStr}`} />

      {/* Goal Mountain + Day Orbit */}
      <div className="grid gap-4 lg:grid-cols-12">
        <SolarCard variant="solar" className="overflow-hidden lg:col-span-7">
          <GoalMountainArt className="h-36 w-full border-b border-white/8" />
          <div className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-medium text-[#f3f5f0]">
                  Today&apos;s priorities
                </h2>
                <p className="text-[11px] text-[#9da698]">Top focus tasks from your active list</p>
              </div>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#c7f042] hover:underline"
              >
                All tasks <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-2">
              {todayPriorities.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#101210]/60 px-5 py-5 text-center">
                  <p className="font-display text-xs text-[#f3f5f0]">No priority tasks yet</p>
                  <p className="mt-1 text-[11px] text-[#9da698]">
                    Add a task and mark it as high urgency or a today priority.
                  </p>
                </div>
              ) : (
                todayPriorities.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-xl border border-white/8 bg-[#101210]/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#f3f5f0]">{task.title}</p>
                      {task.due_at ? (
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#9da698]">
                          <Clock className="h-3 w-3 text-[#c7f042]" />
                          Due {formatLocalDate(task.due_at, "MMM d", ctx.timezone)}
                        </p>
                      ) : null}
                    </div>
                    <span className="shrink-0 rounded-full border border-[#c7f042]/30 bg-[#c7f042]/10 px-2 py-0.5 text-[10px] font-medium capitalize text-[#d8f778]">
                      {task.priority}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </SolarCard>

        <div className="lg:col-span-5">
          <DayOrbitWidget
            taskCompletionRatio={taskCompletionRatio}
            habitCompletionRatio={habitCompletionRatio}
            focusMinutesToday={focusMinutesToday}
            timezone={ctx.timezone}
            delayMs={150}
            className="h-full"
          />
        </div>
      </div>

      {/* Goals, Recent Activity, Quick Actions / Deadlines */}
      <div className="grid gap-4 lg:grid-cols-3">
        <SolarCard variant="emerald" delayMs={120} className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-medium text-[#f3f5f0]">
                What to achieve
              </h2>
              <p className="text-[11px] text-[#9da698]">Click a goal for details</p>
            </div>
            <Link href="/goals" className="text-[11px] text-[#8fd9c1] hover:underline">
              Manage
            </Link>
          </div>
          <DashboardGoalsList goals={goalPreviews} />
        </SolarCard>

        <SolarCard variant="water" delayMs={160} className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-medium text-[#f3f5f0]">
                Recent activity
              </h2>
              <p className="text-[11px] text-[#9da698]">Latest recorded entries</p>
            </div>
            <Link href="/my-day" className="text-[11px] text-[#6ec1dc] hover:underline">
              Timeline
            </Link>
          </div>
          <div className="space-y-2">
            {activities.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#101210]/60 px-5 py-7 text-center">
                <Sun className="mb-2 h-4 w-4 text-[#6ec1dc]" />
                <p className="font-display text-xs text-[#f3f5f0]">No activities recorded</p>
                <p className="mt-1 text-[11px] text-[#9da698]">
                  Log today&apos;s work in My Day or AI Tracker.
                </p>
              </div>
            ) : (
              activities.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between border-b border-white/8 pb-2 text-xs last:border-0 last:pb-0"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate text-[#f3f5f0]">{a.title}</p>
                    <p className="text-[10px] text-[#778073]">
                      {a.activity_date} · {a.activity_type}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#6ec1dc]/30 bg-[#6ec1dc]/12 px-2 py-0.5 text-[10px] text-[#a7dce9]">
                    {a.duration_minutes ? formatDuration(a.duration_minutes) : a.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </SolarCard>

        <SolarCard variant="neutral" delayMs={200} className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-medium text-[#f3f5f0]">
                Quick actions &amp; deadlines
              </h2>
              <p className="text-[11px] text-[#9da698]">Jump straight into capture</p>
            </div>
            <Link href="/tasks" className="text-[11px] text-[#c7f042] hover:underline">
              All
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mb-3">
            {[
              { href: "/tasks", label: "Add task", icon: Plus },
              { href: "/focus", label: "Focus room", icon: Timer },
              { href: "/journal", label: "Journal", icon: BookOpen },
              { href: "/ai-tracker", label: "AI Capture", icon: Sparkles },
            ].map((q) => {
              const Icon = q.icon;
              return (
                <Link
                  key={q.href}
                  href={q.href}
                  className="flex items-center gap-2 rounded-lg border border-white/8 bg-[#101210]/70 px-2.5 py-2 text-[11px] text-[#e2e7df] transition-colors hover:border-[#c7f042]/40 hover:bg-[#1a1e19]"
                >
                  <Icon className="h-3.5 w-3.5 text-[#c7f042]" />
                  <span>{q.label}</span>
                </Link>
              );
            })}
          </div>
          {upcomingDeadlines.length === 0 ? (
            <p className="text-[11px] text-[#778073]">No upcoming task deadlines yet.</p>
          ) : (
            <div className="space-y-1.5 border-t border-white/8 pt-2.5">
              {upcomingDeadlines.slice(0, 3).map((t) => (
                <div key={t.id} className="flex items-center justify-between text-[11px]">
                  <span className="truncate text-[#e2e7df]">{t.title}</span>
                  <span className="ml-2 shrink-0 text-[#9da698]">
                    {formatLocalDate(t.due_at!, "MMM d", ctx.timezone)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SolarCard>
      </div>
    </div>
  );
}
