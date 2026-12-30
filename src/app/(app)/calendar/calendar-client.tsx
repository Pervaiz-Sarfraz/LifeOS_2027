"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Plus,
  Info,
  RefreshCw,
  Trash2,
  Link2,
  Unlink,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectField } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
} from "@/features/secondary/actions";
import type { CalendarEvent, Task } from "@/types/database";

interface GoogleConnectionInfo {
  status: "disconnected" | "connected" | "error";
  email: string | null;
  lastSyncedAt: string | null;
}

interface GoogleCalendarOption {
  id: string;
  summary: string;
  primary: boolean;
}

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CalendarClient({
  events,
  tasks,
  googleConfigured,
  encryptionConfigured,
  googleConnection,
}: {
  events: CalendarEvent[];
  tasks: Pick<Task, "id" | "title" | "due_at" | "status">[];
  googleConfigured: boolean;
  encryptionConfigured: boolean;
  googleConnection: GoogleConnectionInfo | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gErr = params.get("google_error");
    const gOk = params.get("google");
    if (gOk === "connected") {
      setStatusMsg("Google Calendar connected successfully. Click Sync Now to import events.");
    } else if (gErr === "missing_calendar_scope") {
      setError(
        "Google Calendar permissions were not granted. Please reconnect and make sure both Google Calendar permission checkboxes are selected on the Google consent screen."
      );
    } else if (gErr === "access_denied") {
      setError("Google Calendar connection was cancelled.");
    } else if (gErr === "state_verification_failed" || gErr === "invalid_state") {
      setError("OAuth security verification failed or expired. Please try connecting again.");
    } else if (gErr) {
      setError("Could not complete Google Calendar connection. Please try again.");
    }
  }, []);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [pushToGoogle, setPushToGoogle] = useState(false);
  const [calendars, setCalendars] = useState<GoogleCalendarOption[]>([]);
  const [selectedCalId, setSelectedCalId] = useState("primary");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [pending, startTransition] = useTransition();

  const isConnected = googleConnection?.status === "connected";

  useEffect(() => {
    if (!isConnected) return;
    fetch("/api/calendar/google/calendars")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.calendars) {
          setCalendars(data.calendars as GoogleCalendarOption[]);
          setSelectedCalId(String(data.selected_calendar_id || "primary"));
        }
      })
      .catch(() => {
        // Non-fatal
      });
  }, [isConnected]);

  async function handleSelectCalendar(calendarId: string) {
    setSelectedCalId(calendarId);
    setError(null);
    const res = await fetch("/api/calendar/google/calendars", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calendar_id: calendarId }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not change selected calendar.");
    } else {
      setStatusMsg("Selected Google calendar updated.");
    }
  }

  async function handleSync() {
    setSyncing(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/calendar/google/sync", { method: "POST" });
      const data = (await res.json()) as {
        inserted?: number;
        updated?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Sync failed.");
        return;
      }
      setStatusMsg(
        `Synced with Google Calendar (${data.inserted ?? 0} added, ${data.updated ?? 0} updated).`
      );
      router.refresh();
    } catch {
      setError("Network error while syncing Google Calendar.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/calendar/google/disconnect", { method: "POST" });
      if (!res.ok) {
        setError("Could not disconnect Google Calendar.");
        return;
      }
      setCalendars([]);
      setPushToGoogle(false);
      setStatusMsg("Google Calendar disconnected.");
      router.refresh();
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const fd = new FormData(e.currentTarget);
    const form = e.currentTarget;
    startTransition(async () => {
      const res = await createCalendarEvent({
        title: String(fd.get("title") ?? ""),
        starts_at: String(fd.get("starts_at") ?? ""),
        ends_at: String(fd.get("ends_at") ?? ""),
        push_to_google: pushToGoogle && isConnected,
      });
      if (!res.success) setError(res.error ?? "Could not create event.");
      else {
        form.reset();
        setStatusMsg(
          pushToGoogle && isConnected
            ? "Event created in Google Calendar and LifeOS."
            : "Internal event created."
        );
      }
    });
  }

  function startEdit(ev: CalendarEvent) {
    setEditingId(ev.id);
    setEditTitle(ev.title);
    setEditStart(toLocalInputValue(ev.starts_at));
    setEditEnd(toLocalInputValue(ev.ends_at));
  }

  function saveEdit(id: string) {
    setError(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await updateCalendarEvent(id, {
        title: editTitle,
        starts_at: editStart,
        ends_at: editEnd,
      });
      if (!res.success) setError(res.error ?? "Could not update event.");
      else {
        setEditingId(null);
        setStatusMsg("Event updated.");
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Google Calendar Connection Status */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0c121b] p-4 text-xs text-slate-300 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div className="space-y-1">
            <p className="font-medium text-slate-100">
              Google Calendar Integration:{" "}
              {isConnected ? (
                <Badge variant="default">Connected</Badge>
              ) : googleConnection?.status === "error" ? (
                <Badge variant="rose">Reconnect required</Badge>
              ) : googleConfigured ? (
                <Badge variant="teal">OAuth configured</Badge>
              ) : (
                <Badge variant="amber">Not configured</Badge>
              )}
            </p>
            {isConnected ? (
              <p className="text-slate-400">
                {googleConnection?.email ? `Account: ${googleConnection.email} · ` : ""}
                {googleConnection?.lastSyncedAt
                  ? `Last synced: ${new Date(googleConnection.lastSyncedAt).toLocaleString()}`
                  : "Not synced yet"}
              </p>
            ) : (
              <p className="text-slate-400">
                Built-in LifeOS calendar works immediately without external OAuth.{" "}
                {!googleConfigured ? (
                  <>
                    Set <code className="text-slate-200">GOOGLE_CLIENT_ID</code>,{" "}
                    <code className="text-slate-200">GOOGLE_CLIENT_SECRET</code>
                    {!encryptionConfigured ? (
                      <>
                        , and <code className="text-slate-200">TOKEN_ENCRYPTION_KEY</code>
                      </>
                    ) : null}{" "}
                    to enable Google Calendar sync.
                  </>
                ) : (
                  "Connect your Google account to sync and manage events."
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isConnected ? (
            <>
              {calendars.length > 0 ? (
                <SelectField
                  aria-label="Select Google Calendar"
                  value={selectedCalId}
                  onChange={(e) => void handleSelectCalendar(e.target.value)}
                  className="h-8 w-44 text-xs"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.summary}{c.primary ? " (Primary)" : ""}
                    </option>
                  ))}
                </SelectField>
              ) : null}
              <Button size="sm" variant="secondary" disabled={syncing} onClick={() => void handleSync()}>
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                Sync Now
              </Button>
              <Button size="sm" variant="outline" disabled={disconnecting} onClick={() => void handleDisconnect()}>
                <Unlink className="h-3.5 w-3.5" />
                Disconnect
              </Button>
            </>
          ) : googleConfigured ? (
            <Button asChild size="sm">
              <a href="/api/calendar/google/connect">
                <Link2 className="h-3.5 w-3.5" />
                {googleConnection?.status === "error"
                  ? "Reconnect Google Calendar"
                  : "Connect Google Calendar"}
              </a>
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {statusMsg}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Add Event</CardTitle>
          <CardDescription>Schedule deep work blocks, meetings, or milestones</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3"><Label>Title</Label><Input name="title" required placeholder="Weekly planning review" /></div>
            <div><Label>Start</Label><Input name="starts_at" type="datetime-local" required /></div>
            <div><Label>End</Label><Input name="ends_at" type="datetime-local" required /></div>
            <div className="flex items-end"><Button type="submit" size="sm" disabled={pending} className="w-full"><Plus className="h-3.5 w-3.5" /> Add Event</Button></div>
            {isConnected ? (
              <label className="flex items-center gap-2 text-xs text-slate-300 sm:col-span-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pushToGoogle}
                  onChange={(e) => setPushToGoogle(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
                Also create this event in Google Calendar ({selectedCalId})
              </label>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-200">Planned Events</h2>
          {events.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No events scheduled" description="Create an internal calendar event above or sync Google Calendar." />
          ) : (
            events.map((ev) => (
              <Card key={ev.id}>
                <CardContent className="p-4 text-xs">
                  {editingId === ev.id ? (
                    <div className="space-y-2">
                      <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="h-8 text-xs" />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input type="datetime-local" value={editStart} onChange={(e) => setEditStart(e.target.value)} className="h-8 text-xs" />
                        <Input type="datetime-local" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} className="h-8 text-xs" />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                          <X className="h-3.5 w-3.5" /> Cancel
                        </Button>
                        <Button size="sm" disabled={pending} onClick={() => saveEdit(ev.id)}>
                          <Check className="h-3.5 w-3.5" /> Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-slate-100">{ev.title}</p>
                          <Badge variant={ev.provider === "google" ? "sky" : "secondary"}>
                            {ev.provider === "google" ? "Google" : "Internal"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-slate-400">
                          {new Date(ev.starts_at).toLocaleString()} → {new Date(ev.ends_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Edit event" onClick={() => startEdit(ev)}>
                          <Pencil className="h-3.5 w-3.5 text-slate-400" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Delete event"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await deleteCalendarEvent(ev.id);
                              if (!res.success) setError(res.error ?? "Could not delete event.");
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-slate-500 hover:text-rose-400" />
                        </Button>
                      </div>
                    </div>
                  )}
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
