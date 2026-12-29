"use client";

import { useState, useTransition } from "react";
import { Plus, Sun, Trash2, CheckCircle2, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { createActivity, deleteActivity, updateActivityStatus } from "@/features/activities/actions";
import { formatDuration } from "@/lib/utils";
import type { ActivityEntry, Goal } from "@/types/database";

export function MyDayClient({
  activities,
  goals,
  selectedDate,
}: {
  activities: ActivityEntry[];
  goals: Pick<Goal, "id" | "title">[];
  selectedDate: string;
}) {
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const totalMinutes = activities
    .filter((a) => a.status === "completed")
    .reduce((sum, a) => sum + (a.duration_minutes ?? 0), 0);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      title: String(fd.get("title") ?? ""),
      activity_type: String(fd.get("activity_type") ?? "other"),
      status: String(fd.get("status") ?? "completed"),
      activity_date: selectedDate,
      duration_minutes: fd.get("duration_minutes") ? Number(fd.get("duration_minutes")) : null,
      goal_id: String(fd.get("goal_id") ?? "") || null,
      description: String(fd.get("description") ?? "") || null,
      source: "manual",
    };

    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createActivity(payload);
      if (!res.success) {
        setError(res.error ?? "Could not log activity.");
        return;
      }
      form.reset();
      setShowForm(false);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Clock className="h-4 w-4 text-emerald-400" />
          <span>Completed time logged: <strong className="text-slate-100">{formatDuration(totalMinutes)}</strong></span>
        </div>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Cancel" : "Log Activity"}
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
            <CardTitle>Log an activity</CardTitle>
            <CardDescription>Distinguish planned vs completed activities clearly</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="act-title">Activity title</Label>
                <Input id="act-title" name="title" required placeholder="e.g., Studied Next.js App Router and RLS" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-type">Type</Label>
                <SelectField id="act-type" name="activity_type" defaultValue="study">
                  <option value="work">Work</option>
                  <option value="study">Study</option>
                  <option value="learning">Learning</option>
                  <option value="exercise">Exercise</option>
                  <option value="personal">Personal</option>
                  <option value="meeting">Meeting</option>
                  <option value="focus">Focus</option>
                  <option value="other">Other</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-status">Status</Label>
                <SelectField id="act-status" name="status" defaultValue="completed">
                  <option value="planned">Planned</option>
                  <option value="completed">Completed</option>
                  <option value="not_completed">Not completed</option>
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-duration">Duration (minutes)</Label>
                <Input id="act-duration" name="duration_minutes" type="number" min="0" max="1440" placeholder="60" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-goal">Related goal (optional)</Label>
                <SelectField id="act-goal" name="goal_id">
                  <option value="">None</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="act-desc">Notes (optional)</Label>
                <Textarea id="act-desc" name="description" placeholder="What did you finish or learn?" />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" disabled={pending}>Save activity</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {activities.length === 0 ? (
        <EmptyState
          icon={Sun}
          title="Nothing recorded for this date yet"
          description="Log what you planned or accomplished today—or use AI Tracker for natural-language capture."
          actionLabel="Open AI Tracker"
          actionHref="/ai-tracker"
        />
      ) : (
        <div className="space-y-2.5">
          {activities.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium text-slate-100">{a.title}</h3>
                    <Badge
                      variant={
                        a.status === "completed"
                          ? "default"
                          : a.status === "planned"
                          ? "sky"
                          : "rose"
                      }
                    >
                      {a.status.replace("_", " ")}
                    </Badge>
                    <Badge variant="secondary">{a.activity_type}</Badge>
                    <Badge variant="teal">{a.source}</Badge>
                  </div>
                  {a.description ? (
                    <p className="text-xs text-slate-400">{a.description}</p>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {a.duration_minutes ? (
                    <span className="text-xs font-medium text-slate-300">
                      {formatDuration(a.duration_minutes)}
                    </span>
                  ) : null}
                  {a.status !== "completed" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        startTransition(() => {
                          void updateActivityStatus(a.id, "completed");
                        })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      Complete
                    </Button>
                  ) : null}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete activity"
                    onClick={() =>
                      startTransition(() => {
                        void deleteActivity(a.id);
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-slate-500 hover:text-rose-400" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
