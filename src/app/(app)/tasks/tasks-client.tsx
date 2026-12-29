"use client";

import { useState, useTransition } from "react";
import { Plus, CheckCircle2, Circle, Archive, Star, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { archiveTask, createTask, toggleTaskComplete } from "@/features/tasks/actions";
import { getLocalDateString } from "@/lib/date-utils";
import type { Goal, Task } from "@/types/database";

type FilterTab = "today" | "upcoming" | "overdue" | "completed" | "all";

export function TasksClient({
  initialTasks,
  goals,
  timezone,
}: {
  initialTasks: Task[];
  goals: Pick<Goal, "id" | "title">[];
  timezone: string;
}) {
  const [tab, setTab] = useState<FilterTab>("all");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const todayStr = getLocalDateString(new Date(), timezone);

  const filtered = initialTasks.filter((t) => {
    const dueStr = t.due_at ? getLocalDateString(new Date(t.due_at), timezone) : null;
    if (tab === "completed") return t.status === "completed";
    if (tab === "today") return t.status !== "completed" && (t.is_today_priority || dueStr === todayStr);
    if (tab === "overdue") return t.status !== "completed" && dueStr !== null && dueStr < todayStr;
    if (tab === "upcoming") return t.status !== "completed" && dueStr !== null && dueStr > todayStr;
    return true;
  });

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const dueDate = String(fd.get("due_date") ?? "");
    const payload = {
      title: String(fd.get("title") ?? ""),
      priority: String(fd.get("priority") ?? "medium"),
      goal_id: String(fd.get("goal_id") ?? "") || null,
      due_at: dueDate ? `${dueDate}T12:00:00Z` : null,
      is_today_priority: fd.get("is_today_priority") === "on",
      notes: String(fd.get("notes") ?? "") || null,
    };

    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createTask(payload);
      if (!res.success) {
        setError(res.error ?? "Could not create task.");
        return;
      }
      form.reset();
      setShowForm(false);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["today", "Today"],
              ["upcoming", "Upcoming"],
              ["overdue", "Overdue"],
              ["completed", "Completed"],
              ["all", "All"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === key
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Cancel" : "Add Task"}
        </Button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="task-title">Task title</Label>
                <Input id="task-title" name="title" required placeholder="e.g., Review PostgreSQL RLS policies" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Priority</Label>
                <SelectField id="task-priority" name="priority" defaultValue="medium">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-due">Due date</Label>
                <Input id="task-due" name="due_date" type="date" defaultValue={todayStr} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-goal">Linked goal (optional)</Label>
                <SelectField id="task-goal" name="goal_id">
                  <option value="">None</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </SelectField>
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_today_priority"
                    className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-emerald-500"
                  />
                  Mark as today&apos;s priority
                </label>
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  Save task
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          title="No tasks in this view"
          description="Add a task or switch tabs to see other tasks."
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => {
            const done = task.status === "completed";
            const dueStr = task.due_at ? getLocalDateString(new Date(task.due_at), timezone) : null;
            const overdue = !done && dueStr !== null && dueStr < todayStr;
            const goal = goals.find((g) => g.id === task.goal_id);

            return (
              <div
                key={task.id}
                className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-[#0c121b] px-4 py-3 transition-colors hover:border-slate-700"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label={done ? "Reopen task" : "Complete task"}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await toggleTaskComplete(task.id, !done);
                        if (!res.success) setError(res.error ?? "Could not update task.");
                      })
                    }
                    className="shrink-0 cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-500 hover:text-emerald-400" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`truncate text-sm font-medium ${
                        done ? "text-slate-500 line-through" : "text-slate-100"
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {dueStr ? (
                        <span className={`inline-flex items-center gap-1 ${overdue ? "text-rose-400 font-medium" : ""}`}>
                          <Clock className="h-3 w-3" />
                          {overdue ? `Overdue (${dueStr})` : dueStr}
                        </span>
                      ) : null}
                      {goal ? <Badge variant="secondary">{goal.title}</Badge> : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-2">
                  {task.is_today_priority ? (
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  ) : null}
                  <Badge
                    variant={
                      task.priority === "critical"
                        ? "rose"
                        : task.priority === "high"
                        ? "amber"
                        : "default"
                    }
                  >
                    {task.priority}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Archive task"
                    onClick={() =>
                      startTransition(async () => {
                        const res = await archiveTask(task.id);
                        if (!res.success) setError(res.error ?? "Could not archive task.");
                      })
                    }
                  >
                    <Archive className="h-4 w-4 text-slate-500 hover:text-rose-400" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
