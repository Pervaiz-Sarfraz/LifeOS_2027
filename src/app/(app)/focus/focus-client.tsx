"use client";

import { useEffect, useState, useTransition } from "react";
import { Play, Pause, Square, AlertCircle, Timer } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  finishFocusSession,
  incrementInterruption,
  pauseFocusSession,
  resumeFocusSession,
  startFocusSession,
} from "@/features/focus/actions";
import { calculateFocusElapsedSeconds } from "@/lib/date-utils";
import { formatDuration } from "@/lib/utils";
import type { FocusSession, Goal, Task } from "@/types/database";

function formatClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function FocusClient({
  activeSession: initialActive,
  history,
  tasks,
  goals,
}: {
  activeSession: FocusSession | null;
  history: FocusSession[];
  tasks: Pick<Task, "id" | "title">[];
  goals: Pick<Goal, "id" | "title">[];
}) {
  const [active, setActive] = useState<FocusSession | null>(initialActive);
  // Initialize to 0 so SSR and client hydration always match; sync after mount in useEffect.
  const [elapsed, setElapsed] = useState<number>(0);
  const [taskId, setTaskId] = useState("");
  const [goalId, setGoalId] = useState("");
  const [notes, setNotes] = useState(initialActive?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setActive(initialActive);
    if (initialActive) {
      setElapsed(calculateFocusElapsedSeconds(initialActive));
      setNotes(initialActive.notes ?? "");
    } else {
      setElapsed(0);
    }
  }, [initialActive]);

  // Display tick only; authoritative duration is always computed from server timestamps
  useEffect(() => {
    if (!active || active.status !== "running") return;
    const id = setInterval(() => {
      setElapsed(calculateFocusElapsedSeconds(active));
    }, 1000);
    return () => clearInterval(id);
  }, [active]);

  function handleStart() {
    setError(null);
    startTransition(async () => {
      const res = await startFocusSession({
        task_id: taskId || null,
        goal_id: goalId || null,
        notes: notes || null,
      });
      if (!res.success) {
        setError(res.error ?? "Could not start session.");
        return;
      }
      if (res.data) setActive(res.data);
    });
  }

  function handlePause() {
    if (!active) return;
    setError(null);
    startTransition(async () => {
      const res = await pauseFocusSession(active.id);
      if (res.success && res.data) setActive(res.data);
      else if (!res.success) setError(res.error ?? "Could not pause session.");
    });
  }

  function handleResume() {
    if (!active) return;
    setError(null);
    startTransition(async () => {
      const res = await resumeFocusSession(active.id);
      if (res.success && res.data) setActive(res.data);
      else if (!res.success) setError(res.error ?? "Could not resume session.");
    });
  }

  function handleFinish() {
    if (!active) return;
    setError(null);
    startTransition(async () => {
      const res = await finishFocusSession(active.id, notes);
      if (res.success) {
        setActive(null);
        setElapsed(0);
        setNotes("");
      } else {
        setError(res.error ?? "Could not finish session.");
      }
    });
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      <Card className="border-emerald-500/20 bg-gradient-to-b from-[#0c141d] to-[#080d14]">
        <CardHeader className="items-center text-center">
          <Badge variant={active?.status === "running" ? "default" : active?.status === "paused" ? "amber" : "secondary"}>
            {active ? active.status.toUpperCase() : "READY"}
          </Badge>
          <div className="mt-4 font-mono text-5xl font-semibold tracking-wider text-white sm:text-6xl">
            {formatClock(elapsed)}
          </div>
          <CardDescription className="mt-2">
            Persisted server timestamps — refreshing the page recovers your active session.
          </CardDescription>
        </CardHeader>

        <CardContent className="mx-auto max-w-lg space-y-4">
          {!active ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="focus-task">Task (optional)</Label>
                <SelectField id="focus-task" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                  <option value="">None</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="focus-goal">Goal (optional)</Label>
                <SelectField id="focus-goal" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                  <option value="">None</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </SelectField>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="focus-notes">Session intention / notes</Label>
            <Input
              id="focus-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What are you focusing on?"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {!active ? (
              <Button size="lg" onClick={handleStart} disabled={pending}>
                <Play className="h-4 w-4" /> Start Focus
              </Button>
            ) : (
              <>
                {active.status === "running" ? (
                  <Button variant="secondary" onClick={handlePause} disabled={pending}>
                    <Pause className="h-4 w-4" /> Pause
                  </Button>
                ) : (
                  <Button onClick={handleResume} disabled={pending}>
                    <Play className="h-4 w-4" /> Resume
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() =>
                    startTransition(() => {
                      void incrementInterruption(active.id);
                    })
                  }
                  disabled={pending}
                >
                  <AlertCircle className="h-4 w-4 text-amber-400" />
                  Interruption ({active.interruption_count})
                </Button>
                <Button variant="destructive" onClick={handleFinish} disabled={pending}>
                  <Square className="h-4 w-4" /> Finish & Save
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Recent Focus History</h2>
        {history.length === 0 ? (
          <EmptyState
            icon={Timer}
            title="No completed focus sessions yet"
            description="Complete your first session above to log focus minutes automatically."
          />
        ) : (
          <div className="grid gap-2.5">
            {history.map((s) => {
              const mins = Math.round(calculateFocusElapsedSeconds(s) / 60);
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0c121b] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-200">{s.notes || "Focus session"}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {new Date(s.started_at).toLocaleString()} · {s.interruption_count} interruptions
                    </p>
                  </div>
                  <Badge variant="default">{formatDuration(mins)}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
