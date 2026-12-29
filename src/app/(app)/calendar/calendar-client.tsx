"use client";

import { useState, useTransition } from "react";
import { CalendarDays, Plus, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { createCalendarEvent } from "@/features/secondary/actions";
import type { CalendarEvent, Task } from "@/types/database";

export function CalendarClient({
  events,
  tasks,
  googleConfigured,
}: {
  events: CalendarEvent[];
  tasks: Pick<Task, "id" | "title" | "due_at" | "status">[];
  googleConfigured: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createCalendarEvent({
        title: String(fd.get("title") ?? ""),
        starts_at: String(fd.get("starts_at") ?? ""),
        ends_at: String(fd.get("ends_at") ?? ""),
      });
      if (!res.success) setError(res.error ?? "Could not create event.");
      else form.reset();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-[#0c121b] p-4 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        <div>
          <p className="font-medium text-slate-100">
            Google Calendar Integration:{" "}
            <Badge variant={googleConfigured ? "default" : "amber"}>
              {googleConfigured ? "Credentials present (OAuth ready)" : "Not configured"}
            </Badge>
          </p>
          <p className="mt-1 text-slate-400">
            Built-in LifeOS calendar works immediately without external OAuth. To enable optional
            Google Calendar sync later, supply <code className="text-slate-200">GOOGLE_CLIENT_ID</code> and{" "}
            <code className="text-slate-200">GOOGLE_CLIENT_SECRET</code> in <code className="text-slate-200">.env.local</code>.
          </p>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Add Built-In Event</CardTitle>
          <CardDescription>Schedule deep work blocks, meetings, or milestones</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3"><Label>Title</Label><Input name="title" required placeholder="Weekly planning review" /></div>
            <div><Label>Start</Label><Input name="starts_at" type="datetime-local" required /></div>
            <div><Label>End</Label><Input name="ends_at" type="datetime-local" required /></div>
            <div className="flex items-end"><Button type="submit" size="sm" disabled={pending} className="w-full"><Plus className="h-3.5 w-3.5" /> Add Event</Button></div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-200">Planned Events</h2>
          {events.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No events scheduled" description="Create an internal calendar event above." />
          ) : (
            events.map((ev) => (
              <Card key={ev.id}>
                <CardContent className="p-4 text-xs">
                  <p className="font-medium text-slate-100">{ev.title}</p>
                  <p className="mt-1 text-slate-400">
                    {new Date(ev.starts_at).toLocaleString()} → {new Date(ev.ends_at).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-200">Task Due Dates</h2>
          {tasks.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No dated tasks" description="Assign due dates to tasks to view them on your calendar." />
          ) : (
            tasks.map((t) => (
              <Card key={t.id}>
                <CardContent className="flex items-center justify-between p-4 text-xs">
                  <span className="font-medium text-slate-200">{t.title}</span>
                  <span className="text-slate-400">{t.due_at ? new Date(t.due_at).toLocaleDateString() : ""}</span>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
