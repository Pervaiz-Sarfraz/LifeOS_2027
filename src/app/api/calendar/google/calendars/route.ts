import { NextResponse } from "next/server";
import { z } from "zod";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/security/crypto";
import {
  getActiveGoogleBundle,
  listGoogleCalendars,
  withGoogleCalendarAuth,
} from "@/lib/google/calendar";

const selectCalendarSchema = z.object({
  calendar_id: z.string().trim().min(1).max(256),
});

export async function GET() {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  try {
    const { selectedCalendarId, calendars } = await withGoogleCalendarAuth(
      supabase,
      ctx.workspaceId,
      async (bundle) => {
        const list = await listGoogleCalendars(bundle.access_token);
        return {
          selectedCalendarId: bundle.calendar_id || "primary",
          calendars: list,
        };
      }
    );
    return NextResponse.json({
      selected_calendar_id: selectedCalendarId,
      calendars: calendars.map((c) => ({
        id: c.id,
        summary: c.summary,
        primary: Boolean(c.primary),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load calendars." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = selectCalendarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid calendar ID." },
      { status: 400 }
    );
  }

  try {
    const { bundle, connectionId } = await getActiveGoogleBundle(supabase, ctx.workspaceId);
    const updatedBundle = { ...bundle, calendar_id: parsed.data.calendar_id };
    const { error } = await supabase
      .from("calendar_connections")
      .update({ token_reference: encryptSecret(JSON.stringify(updatedBundle)) })
      .eq("id", connectionId)
      .eq("workspace_id", ctx.workspaceId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({
      success: true,
      selected_calendar_id: parsed.data.calendar_id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update selected calendar." },
      { status: 400 }
    );
  }
}
