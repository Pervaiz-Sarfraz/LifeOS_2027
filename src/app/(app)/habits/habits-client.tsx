"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, Flame, CheckCircle2, Circle, Archive } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { archiveHabit, createHabit, logHabitCompletion } from "@/features/habits/actions";
import { calculateHabitStreak, isHabitScheduledOnDate } from "@/lib/date-utils";
import type { Habit, HabitLog, LifeCategory } from "@/types/database";

const WEEKDAYS = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
];

export function HabitsClient({
  habits,
  logs,
  categories,
  todayStr,
}: {
  habits: Habit[];
  logs: HabitLog[];
  categories: LifeCategory[];
  todayStr: string;
}) {
  const [showForm, setShowForm] = useState(false);
  const [freqType, setFreqType] = useState<"daily" | "weekdays">("daily");
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [localHabits, setLocalHabits] = useState<Habit[]>(habits);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setLocalHabits(habits);
  }, [habits]);

  function toggleDay(day: number) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      title: String(fd.get("title") ?? ""),
      category_id: String(fd.get("category_id") ?? "") || null,
      frequency:
        freqType === "daily"
          ? { type: "daily" as const }
          : { type: "weekdays" as const, days: selectedDays.length > 0 ? selectedDays : [1, 2, 3, 4, 5] },
      target_value: fd.get("target_value") ? Number(fd.get("target_value")) : null,
      unit: String(fd.get("unit") ?? "") || null,
    };

    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createHabit(payload);
      if (!res.success) {
        setError(res.error ?? "Could not create habit.");
        return;
      }
      if (res.data) {
        const created = res.data;
        setLocalHabits((prev) =>
          prev.some((h) => h.id === created.id) ? prev : [created, ...prev]
        );
      }
      form.reset();
      setShowForm(false);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Cancel" : "New Habit"}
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
                <Label htmlFor="habit-title">Habit title</Label>
                <Input id="habit-title" name="title" required placeholder="e.g., Study AI engineering for 60 minutes" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="habit-cat">Life category</Label>
                <SelectField id="habit-cat" name="category_id">
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="habit-freq">Recurrence</Label>
                <SelectField
                  id="habit-freq"
                  value={freqType}
                  onChange={(e) => setFreqType(e.target.value as "daily" | "weekdays")}
                >
                  <option value="daily">Daily</option>
                  <option value="weekdays">Selected weekdays</option>
                </SelectField>
              </div>

              {freqType === "weekdays" ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Active days</Label>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((wd) => (
                      <button
                        key={wd.value}
                        type="button"
                        onClick={() => toggleDay(wd.value)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          selectedDays.includes(wd.value)
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "border-slate-800 bg-slate-900 text-slate-400"
                        }`}
                      >
                        {wd.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="habit-target">Optional target</Label>
                <Input id="habit-target" name="target_value" type="number" min="0" step="any" placeholder="e.g., 60" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="habit-unit">Unit</Label>
                <Input id="habit-unit" name="unit" placeholder="e.g., minutes, pages" />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  Save habit
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {localHabits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No habits tracked yet"
          description="Create a daily or weekday habit. Historical logs are preserved even after archiving."
        />
      ) : (
        <div className="grid gap-3">
          {localHabits.map((habit) => {
            const hLogs = logs.filter((l) => l.habit_id === habit.id);
            const todayLog = hLogs.find((l) => l.log_date === todayStr);
            const doneToday = Boolean(todayLog?.completed);
            const scheduledToday = isHabitScheduledOnDate(habit.frequency, todayStr);
            const streak = calculateHabitStreak(habit.frequency, hLogs, todayStr);
            const cat = categories.find((c) => c.id === habit.category_id);

            return (
              <Card key={habit.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={doneToday ? "Mark incomplete" : "Mark complete"}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await logHabitCompletion({
                            habit_id: habit.id,
                            log_date: todayStr,
                            completed: !doneToday,
                          });
                          if (!res.success) setError(res.error ?? "Could not update habit log.");
                        })
                      }
                      className="shrink-0 cursor-pointer"
                    >
                      {doneToday ? (
                        <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                      ) : (
                        <Circle className="h-6 w-6 text-slate-600 hover:text-emerald-400" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-medium ${doneToday ? "text-emerald-300" : "text-slate-100"}`}>
                        {habit.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <Badge variant="secondary">
                          {habit.frequency.type === "daily" ? "Daily" : "Selected days"}
                        </Badge>
                        {!scheduledToday ? <Badge variant="amber">Rest day today</Badge> : null}
                        {cat ? <Badge variant="teal">{cat.name}</Badge> : null}
                        {habit.target_value ? (
                          <span>Target: {habit.target_value} {habit.unit ?? ""}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-xs font-medium text-amber-300">
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                      <span>{streak}d</span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Archive habit"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await archiveHabit(habit.id);
                          if (!res.success) setError(res.error ?? "Could not archive habit.");
                        })
                      }
                    >
                      <Archive className="h-4 w-4 text-slate-500 hover:text-rose-400" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
