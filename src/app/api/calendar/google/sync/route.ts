import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  listGoogleEvents,
  withGoogleCalendarAuth,
} from "@/lib/google/calendar";

export async function POST() {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  try {
    const { bundle, connectionId, remoteEvents } = await withGoogleCalendarAuth(
      supabase,
      ctx.workspaceId,
      async (b, cId) => {
        const calId = b.calendar_id || "primary";
        const events = await listGoogleEvents(b.access_token, calId);
        return { bundle: b, connectionId: cId, remoteEvents: events };
      }
    );
    const calendarId = bundle.calendar_id || "primary";

    // Load existing Google events in this workspace to prevent duplicate sync
    const { data: existingRows } = await supabase
      .from("calendar_events")
      .select("id, provider_event_id")
      .eq("workspace_id", ctx.workspaceId)
      .eq("provider", "google");

    const existingMap = new Map<string, string>();
    for (const row of existingRows ?? []) {
      if (row.provider_event_id) existingMap.set(row.provider_event_id, row.id);
    }

    let inserted = 0;
    let updated = 0;
    const seenIds = new Set<string>();

    for (const ev of remoteEvents) {
      if (!ev.id || ev.status === "cancelled") continue;
      const startsRaw = ev.start?.dateTime ?? ev.start?.date;
      const endsRaw = ev.end?.dateTime ?? ev.end?.date;
      if (!startsRaw || !endsRaw) continue;

      seenIds.add(ev.id);
      const allDay = Boolean(!ev.start?.dateTime && ev.start?.date);
      const payload = {
        workspace_id: ctx.workspaceId,
        provider: "google" as const,
        provider_event_id: ev.id,
        title: (ev.summary?.trim() || "(Untitled Google Event)").slice(0, 240),
        description: ev.description?.slice(0, 2000) ?? null,
        starts_at: new Date(startsRaw).toISOString(),
        ends_at: new Date(endsRaw).toISOString(),
        all_day: allDay,
        sync_metadata: {
          calendar_id: calendarId,
          html_link: ev.htmlLink ?? null,
          etag: ev.etag ?? null,
        },
      };

      const existingId = existingMap.get(ev.id);
      if (existingId) {
        const { error } = await supabase
          .from("calendar_events")
          .update(payload)
          .eq("id", existingId)
          .eq("workspace_id", ctx.workspaceId);
        if (!error) updated++;
      } else {
        const { error } = await supabase.from("calendar_events").insert(payload);
        if (!error) inserted++;
      }
    }

    // Update last_synced_at
    const syncedAt = new Date().toISOString();
    await supabase
      .from("calendar_connections")
      .update({ last_synced_at: syncedAt, status: "connected" })
      .eq("id", connectionId)
      .eq("workspace_id", ctx.workspaceId);

    return NextResponse.json({
      success: true,
      calendar_id: calendarId,
      synced_at: syncedAt,
      inserted,
      updated,
      total_remote: seenIds.size,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Google Calendar sync failed." },
      { status: 502 }
    );
  }
}
