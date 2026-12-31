"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  HeartPulse,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  AlertTriangle,
  X,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { DailyAnalysisResponse } from "@/lib/validation/schemas";

export function ActionReviewPanel({
  analysis,
  conversationId,
  logDate,
  requestId,
  onApplied,
  onReject,
}: {
  analysis: DailyAnalysisResponse;
  conversationId: string | null;
  logDate: string;
  requestId: string;
  onApplied: (msg: string) => void;
  onReject: () => void;
}) {
  const [completedTasks, setCompletedTasks] = useState(
    analysis.completed_tasks.map((item) => ({ item, selected: true }))
  );
  const [newTasks, setNewTasks] = useState(
    analysis.new_tasks.map((item) => ({ item, selected: true }))
  );
  const [updatedTasks, setUpdatedTasks] = useState(
    analysis.updated_tasks.map((item) => ({ item, selected: true }))
  );
  const [goalProgress, setGoalProgress] = useState(
    analysis.goal_progress.map((item) => ({ item, selected: true }))
  );
  const [milestones, setMilestones] = useState(
    analysis.milestones.map((item) => ({ item, selected: true }))
  );
  const [habits, setHabits] = useState(
    analysis.habits.map((item) => ({ item, selected: Boolean(item.matched_habit_id) }))
  );
  const [activities, setActivities] = useState(
    analysis.activities.map((item) => ({ item, selected: true }))
  );
  const [saveWellness, setSaveWellness] = useState(Boolean(analysis.wellness));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCount =
    completedTasks.filter((x) => x.selected).length +
    newTasks.filter((x) => x.selected).length +
    updatedTasks.filter((x) => x.selected).length +
    goalProgress.filter((x) => x.selected).length +
    milestones.filter((x) => x.selected).length +
    habits.filter((x) => x.selected).length +
    activities.filter((x) => x.selected).length +
    (saveWellness && analysis.wellness ? 1 : 0);

  const totalCount =
    completedTasks.length +
    newTasks.length +
    updatedTasks.length +
    goalProgress.length +
    milestones.length +
    habits.length +
    activities.length +
    (analysis.wellness ? 1 : 0);

  async function applyChanges(selectAll: boolean) {
    setSaving(true);
    setError(null);
    const keep = (sel: boolean) => (selectAll ? true : sel);

    const payload = {
      request_id: requestId,
      conversation_id: conversationId,
      log_date: logDate,
      save_daily_summary: true,
      achievements: analysis.achievements,
      unfinished_work: analysis.unfinished_work,
      challenges: analysis.challenges,
      recommendations: analysis.recommendations,
      tomorrows_plan: analysis.tomorrows_plan,
      completed_tasks: completedTasks.filter((x) => keep(x.selected)).map((x) => x.item),
      new_tasks: newTasks.filter((x) => keep(x.selected)).map((x) => x.item),
      updated_tasks: updatedTasks.filter((x) => keep(x.selected)).map((x) => x.item),
      goal_progress: goalProgress.filter((x) => keep(x.selected)).map((x) => x.item),
      milestones: milestones.filter((x) => keep(x.selected)).map((x) => x.item),
      habits: habits.filter((x) => keep(x.selected) && x.item.matched_habit_id).map((x) => x.item),
      activities: activities.filter((x) => keep(x.selected)).map((x) => x.item),
      wellness: (selectAll ? Boolean(analysis.wellness) : saveWellness) ? analysis.wellness : null,
      rejected_count: selectAll ? 0 : Math.max(0, totalCount - selectedCount),
    };

    try {
      const res = await fetch("/api/ai/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        stats?: Record<string, number | boolean>;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to apply updates.");
        return;
      }
      const s = json.stats ?? {};
      onApplied(
        `Applied: ${s.completed_tasks ?? 0} completed, ${s.new_tasks ?? 0} new tasks, ${s.updated_tasks ?? 0} updated tasks, ${s.activities_logged ?? 0} activities, ${s.habits_logged ?? 0} habits, ${s.goals_updated ?? 0} goal updates, ${s.goals_created ?? 0} new goals${s.wellness_saved ? ", wellness saved" : ""}.`
      );
    } catch {
      setError("Network error while applying updates.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-emerald-500/30 bg-[#0b131d]">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Daily AI Analysis & Action Review
              </CardTitle>
              <CardDescription>{analysis.summary}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={onReject} disabled={saving}>
                <X className="h-3.5 w-3.5" /> Reject
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void applyChanges(false)}
                disabled={saving || selectedCount === 0}
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Confirm Selected ({selectedCount})
              </Button>
              <Button
                size="sm"
                onClick={() => void applyChanges(true)}
                disabled={saving || totalCount === 0}
              >
                Confirm All
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {analysis.achievements.length > 0 ||
      analysis.unfinished_work.length > 0 ||
      analysis.challenges.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-3">
          {analysis.achievements.length > 0 ? (
            <Card className="border-[#58b89a]/28 bg-[#141a16]">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-xs text-[#8fd9c1]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> What you achieved
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-[#e2e7df]">
                {analysis.achievements.map((item, i) => (
                  <p key={i} className="leading-relaxed">• {item}</p>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {analysis.unfinished_work.length > 0 ? (
            <Card className="border-[#c7f042]/28 bg-[#171912]">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-xs text-[#d8f778]">
                  <RotateCcw className="h-3.5 w-3.5" /> What you&apos;re lacking
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-[#e2e7df]">
                {analysis.unfinished_work.map((item, i) => (
                  <p key={i} className="leading-relaxed">• {item}</p>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {analysis.challenges.length > 0 ? (
            <Card className="border-rose-400/25 bg-[#1a1414]">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-xs text-rose-200">
                  <AlertTriangle className="h-3.5 w-3.5" /> Challenges / Energy drainers
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-[#e2e7df]">
                {analysis.challenges.map((item, i) => (
                  <p key={i} className="leading-relaxed">• {item}</p>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {analysis.clarifications.length > 0 ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4 text-xs text-amber-200 space-y-1">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" /> Clarifications Needed
            </p>
            {analysis.clarifications.map((c, i) => (
              <p key={i}>• {c}</p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Completed Tasks */}
      {completedTasks.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Completed Tasks ({completedTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {completedTasks.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                <input
                  type="checkbox"
                  checked={entry.selected}
                  onChange={(e) =>
                    setCompletedTasks((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                    )
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                <Input
                  value={entry.item.title}
                  onChange={(e) =>
                    setCompletedTasks((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, item: { ...x.item, title: e.target.value } } : x
                      )
                    )
                  }
                  className="h-8 text-xs"
                />
                <Badge variant={entry.item.matched_task_id ? "default" : "secondary"}>
                  {entry.item.matched_task_id ? "Matched" : "New"}
                </Badge>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => setCompletedTasks((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-3.5 w-3.5 text-slate-500" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* New Tasks */}
      {newTasks.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">New Tasks ({newTasks.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {newTasks.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                <input
                  type="checkbox"
                  checked={entry.selected}
                  onChange={(e) =>
                    setNewTasks((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                    )
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                <Input
                  value={entry.item.title}
                  onChange={(e) =>
                    setNewTasks((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, item: { ...x.item, title: e.target.value } } : x
                      )
                    )
                  }
                  className="h-8 text-xs"
                />
                <Badge variant="amber">{entry.item.priority}</Badge>
                <Input
                  type="date"
                  aria-label="New task due date"
                  value={entry.item.due_date ?? ""}
                  onChange={(e) =>
                    setNewTasks((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? { ...x, item: { ...x.item, due_date: e.target.value || null } }
                          : x
                      )
                    )
                  }
                  className="h-8 w-36 text-xs"
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => setNewTasks((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-3.5 w-3.5 text-slate-500" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Updated / Unfinished Tasks */}
      {updatedTasks.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <RotateCcw className="h-4 w-4 text-amber-400" /> Unfinished / Carried Forward ({updatedTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {updatedTasks.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                <input
                  type="checkbox"
                  checked={entry.selected}
                  onChange={(e) =>
                    setUpdatedTasks((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                    )
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                <Input
                  value={entry.item.title}
                  onChange={(e) =>
                    setUpdatedTasks((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, item: { ...x.item, title: e.target.value } } : x
                      )
                    )
                  }
                  className="h-8 text-xs"
                />
                <Input
                  type="date"
                  aria-label="Carried forward task due date"
                  value={entry.item.new_due_date ?? ""}
                  onChange={(e) =>
                    setUpdatedTasks((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? { ...x, item: { ...x.item, new_due_date: e.target.value || null } }
                          : x
                      )
                    )
                  }
                  className="h-8 w-36 text-xs"
                />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Activities */}
      {activities.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Daily Activities ({activities.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {activities.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                <input
                  type="checkbox"
                  checked={entry.selected}
                  onChange={(e) =>
                    setActivities((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                    )
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                <Input
                  value={entry.item.title}
                  onChange={(e) =>
                    setActivities((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, item: { ...x.item, title: e.target.value } } : x
                      )
                    )
                  }
                  className="h-8 text-xs"
                />
                <Input
                  type="date"
                  aria-label="Activity date"
                  value={entry.item.activity_date}
                  onChange={(e) =>
                    setActivities((prev) =>
                      prev.map((x, i) =>
                        i === idx && e.target.value
                          ? { ...x, item: { ...x.item, activity_date: e.target.value } }
                          : x
                      )
                    )
                  }
                  className="h-8 w-36 text-xs"
                />
                <Badge variant="teal">{entry.item.activity_type}</Badge>
                {entry.item.duration_minutes ? (
                  <span className="shrink-0 text-[11px] text-emerald-300">
                    {entry.item.duration_minutes}m
                  </span>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Goals & Habits */}
      {goalProgress.length > 0 || milestones.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Target className="h-4 w-4 text-emerald-400" /> Goal & Milestone Updates
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {goalProgress.map((entry, idx) => (
              <div key={`g-${idx}`} className="space-y-1.5 rounded-xl border border-white/10 bg-[#101210]/80 p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={entry.selected}
                    onChange={(e) =>
                      setGoalProgress((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                      )
                    }
                    className="h-4 w-4 accent-[#c7f042]"
                  />
                  <Input
                    value={entry.item.title}
                    onChange={(e) =>
                      setGoalProgress((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, item: { ...x.item, title: e.target.value } } : x
                        )
                      )
                    }
                    className="h-8 flex-1 text-xs"
                  />
                  {entry.item.suggested_progress_percent != null ? (
                    <Badge variant="default">{entry.item.suggested_progress_percent}%</Badge>
                  ) : null}
                  <Badge variant="teal">
                    {entry.item.action === "update_existing" ? "Update Goal" : "New Goal"}
                  </Badge>
                </div>
                {entry.item.progress_delta_note ? (
                  <p className="pl-6 text-[11px] leading-relaxed text-[#c6cec2]">
                    {entry.item.progress_delta_note}
                  </p>
                ) : null}
                {entry.item.suggested_milestones.length > 0 ? (
                  <p className="pl-6 text-[11px] text-[#9da698]">
                    Next milestones: {entry.item.suggested_milestones.join(" · ")}
                  </p>
                ) : null}
              </div>
            ))}
            {milestones.map((entry, idx) => (
              <div key={`m-${idx}`} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                <input
                  type="checkbox"
                  checked={entry.selected}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                    )
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                <span className="flex-1 text-slate-200">{entry.item.title}</span>
                <Badge variant="teal">{entry.item.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {habits.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Habits ({habits.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {habits.map((entry, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-2.5">
                <input
                  type="checkbox"
                  disabled={!entry.item.matched_habit_id}
                  checked={entry.selected}
                  onChange={(e) =>
                    setHabits((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                    )
                  }
                  className="h-4 w-4 accent-emerald-500"
                />
                <span className="flex-1 text-slate-200">{entry.item.title}</span>
                <Badge variant={entry.item.completed ? "default" : "rose"}>
                  {entry.item.completed ? "Completed" : "Missed"}
                </Badge>
                {!entry.item.matched_habit_id ? (
                  <span className="text-[10px] text-slate-500">No matching habit</span>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Wellness */}
      {analysis.wellness ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <HeartPulse className="h-4 w-4 text-teal-400" /> Self-Reported Wellness
            </CardTitle>
            <CardDescription>Only explicitly reported values — no medical diagnosis.</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={saveWellness}
                onChange={(e) => setSaveWellness(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              <span>
                {[
                  analysis.wellness.sleep_hours != null ? `Sleep: ${analysis.wellness.sleep_hours}h` : null,
                  analysis.wellness.sleep_quality ? `Quality: ${analysis.wellness.sleep_quality}` : null,
                  analysis.wellness.exercise_note,
                  analysis.wellness.physical_condition,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </label>
          </CardContent>
        </Card>
      ) : null}

      {/* Tomorrow's Plan & Recommendations */}
      {analysis.tomorrows_plan.length > 0 || analysis.recommendations.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {analysis.tomorrows_plan.length > 0 ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Tomorrow&apos;s Suggested Plan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-slate-300">
                {analysis.tomorrows_plan.map((item, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-slate-800/60 pb-1.5 last:border-0">
                    <span>{item.title}</span>
                    <Badge variant="amber">{item.priority}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {analysis.recommendations.length > 0 ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Lightbulb className="h-4 w-4 text-amber-400" /> Recommendations
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-slate-300">
                {analysis.recommendations.map((rec, i) => (
                  <p key={i}>• {rec}</p>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
