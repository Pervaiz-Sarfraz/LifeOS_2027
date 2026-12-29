"use client";

import { useState, useTransition } from "react";
import { Plus, Target, CheckCircle2, Circle, Archive, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import { Badge, ProgressBar } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  archiveGoal,
  createGoal,
  createMilestone,
  toggleMilestone,
} from "@/features/goals/actions";
import { calculateGoalProgress } from "@/lib/date-utils";
import type { Goal, LifeCategory, Milestone } from "@/types/database";

export function GoalsClient({
  initialGoals,
  initialMilestones,
  categories,
}: {
  initialGoals: Goal[];
  initialMilestones: Milestone[];
  categories: LifeCategory[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(initialGoals[0]?.id ?? null);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleCreateGoal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      title: String(fd.get("title") ?? ""),
      description: String(fd.get("description") ?? ""),
      category_id: String(fd.get("category_id") ?? "") || null,
      priority: String(fd.get("priority") ?? "medium"),
      target_date: String(fd.get("target_date") ?? "") || null,
      progress_type: String(fd.get("progress_type") ?? "milestones"),
      target_value: fd.get("target_value") ? Number(fd.get("target_value")) : null,
      current_value: fd.get("current_value") ? Number(fd.get("current_value")) : 0,
      unit: String(fd.get("unit") ?? "") || null,
      manual_progress: fd.get("manual_progress") ? Number(fd.get("manual_progress")) : 0,
    };

    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createGoal(payload);
      if (!res.success) {
        setError(res.error ?? "Could not create goal.");
        return;
      }
      form.reset();
      setShowForm(false);
    });
  }

  function handleAddMilestone(goalId: string) {
    const title = (milestoneInputs[goalId] ?? "").trim();
    if (!title) return;
    setError(null);
    startTransition(async () => {
      const res = await createMilestone({ goal_id: goalId, title });
      if (!res.success) {
        setError(res.error ?? "Could not add milestone.");
        return;
      }
      setMilestoneInputs((prev) => ({ ...prev, [goalId]: "" }));
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setShowForm((v) => !v)} size="sm">
          <Plus className="h-4 w-4" />
          {showForm ? "Cancel" : "New Goal"}
        </Button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>Create a new goal</CardTitle>
            <CardDescription>
              Choose milestone-based, numeric, or manual progress tracking
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateGoal} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="goal-title">Goal title</Label>
                <Input id="goal-title" name="title" required placeholder="e.g., Become an AI Systems Engineer" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-category">Life category</Label>
                <SelectField id="goal-category" name="category_id">
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-priority">Priority</Label>
                <SelectField id="goal-priority" name="priority" defaultValue="medium">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-progress-type">Progress method</Label>
                <SelectField id="goal-progress-type" name="progress_type" defaultValue="milestones">
                  <option value="milestones">Milestone-based</option>
                  <option value="numeric">Numeric target</option>
                  <option value="manual">Manual percentage</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-target-date">Target date</Label>
                <Input id="goal-target-date" name="target_date" type="date" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-target-value">Target value (if numeric)</Label>
                <Input id="goal-target-value" name="target_value" type="number" min="0" step="any" placeholder="e.g., 100" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-unit">Unit (optional)</Label>
                <Input id="goal-unit" name="unit" placeholder="e.g., hours, chapters, PKR" />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="goal-desc">Why it matters / description</Label>
                <Textarea id="goal-desc" name="description" placeholder="Write clear motivation and scope..." />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  Save goal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {initialGoals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals yet"
          description="Create your first long-term goal and break it down into milestones."
        />
      ) : (
        <div className="grid gap-4">
          {initialGoals.map((goal) => {
            const gm = initialMilestones.filter((m) => m.goal_id === goal.id);
            const pct = calculateGoalProgress(goal, gm);
            const category = categories.find((c) => c.id === goal.category_id);
            const isExpanded = expandedId === goal.id;

            return (
              <Card key={goal.id}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-100">{goal.title}</h3>
                        <Badge variant={goal.priority === "critical" ? "rose" : goal.priority === "high" ? "amber" : "default"}>
                          {goal.priority}
                        </Badge>
                        {category ? <Badge variant="secondary">{category.name}</Badge> : null}
                        <Badge variant="teal">{goal.progress_type}</Badge>
                      </div>
                      {goal.description ? (
                        <p className="text-xs text-slate-400">{goal.description}</p>
                      ) : null}
                      {goal.target_date ? (
                        <p className="text-[11px] text-slate-500">Target: {goal.target_date}</p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-emerald-400">{pct}%</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Toggle milestones"
                        onClick={() => setExpandedId(isExpanded ? null : goal.id)}
                      >
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Archive goal"
                        onClick={() =>
                          startTransition(async () => {
                            const res = await archiveGoal(goal.id);
                            if (!res.success) setError(res.error ?? "Could not archive goal.");
                          })
                        }
                      >
                        <Archive className="h-4 w-4 text-slate-500 hover:text-rose-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3">
                    <ProgressBar value={pct} />
                  </div>

                  {isExpanded ? (
                    <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
                      <p className="text-xs font-medium text-slate-300">
                        Milestones ({gm.filter((m) => m.status === "completed").length}/{gm.length})
                      </p>

                      {gm.length > 0 ? (
                        <ul className="space-y-2">
                          {gm.map((ms) => {
                            const done = ms.status === "completed";
                            return (
                              <li
                                key={ms.id}
                                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs"
                              >
                                <button
                                  type="button"
                                  className="flex items-center gap-2 text-left cursor-pointer"
                                  onClick={() =>
                                    startTransition(async () => {
                                      const res = await toggleMilestone(ms.id, !done);
                                      if (!res.success) setError(res.error ?? "Could not update milestone.");
                                    })
                                  }
                                >
                                  {done ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                  ) : (
                                    <Circle className="h-4 w-4 text-slate-500" />
                                  )}
                                  <span className={done ? "text-slate-500 line-through" : "text-slate-200"}>
                                    {ms.title}
                                  </span>
                                </button>
                                {ms.due_date ? (
                                  <span className="text-[11px] text-slate-500">{ms.due_date}</span>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-500">No milestones yet.</p>
                      )}

                      <div className="flex gap-2">
                        <Input
                          value={milestoneInputs[goal.id] ?? ""}
                          onChange={(e) =>
                            setMilestoneInputs((prev) => ({
                              ...prev,
                              [goal.id]: e.target.value,
                            }))
                          }
                          placeholder="Add a milestone..."
                          className="h-9 text-xs"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddMilestone(goal.id);
                            }
                          }}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pending}
                          onClick={() => handleAddMilestone(goal.id)}
                        >
                          Add
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
