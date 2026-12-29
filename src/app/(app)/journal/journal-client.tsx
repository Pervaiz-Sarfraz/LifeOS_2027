"use client";

import { useState, useTransition } from "react";
import { BookOpen, Lock, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { createJournalEntry, deleteJournalEntry, upsertDailyLog } from "@/features/journal/actions";
import type { DailyLog, JournalEntry } from "@/types/database";

const ENTRY_TYPES = [
  ["daily_reflection", "Daily reflection"],
  ["gratitude", "Gratitude"],
  ["idea", "Idea"],
  ["lesson", "Lesson"],
  ["challenge", "Challenge"],
  ["future_self_letter", "Future-self letter"],
  ["general", "General"],
] as const;

export function JournalClient({
  entries,
  todayLog,
  todayStr,
}: {
  entries: JournalEntry[];
  todayLog: DailyLog | null;
  todayStr: string;
}) {
  const [showForm, setShowForm] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleCheckIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      log_date: todayStr,
      mood_score: fd.get("mood_score") ? Number(fd.get("mood_score")) : null,
      energy_score: fd.get("energy_score") ? Number(fd.get("energy_score")) : null,
      what_went_well: String(fd.get("what_went_well") ?? "") || null,
      what_was_difficult: String(fd.get("what_was_difficult") ?? "") || null,
      tomorrow_priority: String(fd.get("tomorrow_priority") ?? "") || null,
    };

    startTransition(async () => {
      const res = await upsertDailyLog(payload);
      if (!res.success) {
        setError(res.error ?? "Could not save check-in.");
        return;
      }
      setSavedMsg("Daily check-in saved privately.");
    });
  }

  async function handleCreateEntry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      title: String(fd.get("title") ?? "") || null,
      entry_type: String(fd.get("entry_type") ?? "daily_reflection"),
      content: String(fd.get("content") ?? ""),
      entry_date: todayStr,
    };
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createJournalEntry(payload);
      if (!res.success) {
        setError(res.error ?? "Could not save journal entry.");
        return;
      }
      form.reset();
      setShowForm(false);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs text-emerald-200">
        <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>Journal entries and mood logs are private and excluded from AI requests by default.</span>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}
      {savedMsg ? (
        <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {savedMsg}
        </div>
      ) : null}

      {/* Daily Check-In */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Check-In ({todayStr})</CardTitle>
          <CardDescription>Track mood, energy, reflections, and tomorrow&apos;s priority</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCheckIn} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mood">Mood (1–5)</Label>
              <SelectField id="mood" name="mood_score" defaultValue={todayLog?.mood_score ?? ""}>
                <option value="">Not recorded</option>
                <option value="1">1 — Very low</option>
                <option value="2">2 — Low</option>
                <option value="3">3 — Neutral</option>
                <option value="4">4 — Good</option>
                <option value="5">5 — Great</option>
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="energy">Energy (1–5)</Label>
              <SelectField id="energy" name="energy_score" defaultValue={todayLog?.energy_score ?? ""}>
                <option value="">Not recorded</option>
                <option value="1">1 — Drained</option>
                <option value="2">2 — Low</option>
                <option value="3">3 — Steady</option>
                <option value="4">4 — Energized</option>
                <option value="5">5 — Peak</option>
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="well">What went well?</Label>
              <Textarea id="well" name="what_went_well" defaultValue={todayLog?.what_went_well ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="difficult">What was difficult?</Label>
              <Textarea id="difficult" name="what_was_difficult" defaultValue={todayLog?.what_was_difficult ?? ""} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="tomorrow">Tomorrow&apos;s priority</Label>
              <Input id="tomorrow" name="tomorrow_priority" defaultValue={todayLog?.tomorrow_priority ?? ""} />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" size="sm" disabled={pending}>Save Check-In</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Journal Entries */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-200">Journal Entries</h2>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Cancel" : "New Entry"}
        </Button>
      </div>

      {showForm ? (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleCreateEntry} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="j-title">Title (optional)</Label>
                  <Input id="j-title" name="title" placeholder="Evening thoughts..." />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="j-type">Entry type</Label>
                  <SelectField id="j-type" name="entry_type" defaultValue="daily_reflection">
                    {ENTRY_TYPES.map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </SelectField>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-content">Entry</Label>
                <Textarea id="j-content" name="content" required className="min-h-[140px]" placeholder="Write freely..." />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" disabled={pending}>Save Entry</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {entries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No journal entries yet"
          description="Capture reflections, gratitude, lessons, ideas, or letters to your future self."
        />
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <Card key={entry.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-100">
                        {entry.title || "Untitled entry"}
                      </h3>
                      <Badge variant="teal">{entry.entry_type.replaceAll("_", " ")}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{entry.entry_date}</p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete entry"
                    onClick={() =>
                      startTransition(() => {
                        void deleteJournalEntry(entry.id);
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-slate-500 hover:text-rose-400" />
                  </Button>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                  {entry.content}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
