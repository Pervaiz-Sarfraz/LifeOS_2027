"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { optionalUuidSchema, uuidSchema } from "@/lib/validation/schemas";
import { calculateFocusElapsedSeconds, getLocalDateString } from "@/lib/date-utils";
import type { ActionResult, FocusSession } from "@/types/database";

export async function startFocusSession(input: {
  task_id?: string | null;
  goal_id?: string | null;
  notes?: string | null;
}): Promise<ActionResult<FocusSession>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const taskId = optionalUuidSchema.parse(input.task_id ?? null);
  const goalId = optionalUuidSchema.parse(input.goal_id ?? null);

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("focus_sessions")
    .insert({
      workspace_id: ctx.workspaceId,
      task_id: taskId,
      goal_id: goalId,
      started_at: new Date().toISOString(),
      status: "running",
      interruption_count: 0,
      accumulated_pause_seconds: 0,
      notes: input.notes?.trim() || null,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/focus");
  revalidatePath("/dashboard");
  return { success: true, data: data as FocusSession };
}

export async function pauseFocusSession(sessionId: string): Promise<ActionResult<FocusSession>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(sessionId);
  if (!idCheck.success) return { success: false, error: "Invalid session ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("focus_sessions")
    .update({ status: "paused", paused_at: new Date().toISOString() })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .eq("status", "running")
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/focus");
  return { success: true, data: data as FocusSession };
}

export async function resumeFocusSession(sessionId: string): Promise<ActionResult<FocusSession>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(sessionId);
  if (!idCheck.success) return { success: false, error: "Invalid session ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data: current } = await supabase
    .from("focus_sessions")
    .select("*")
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .single();

  if (!current || current.status !== "paused" || !current.paused_at) {
    return { success: false, error: "Session is not paused." };
  }

  const pauseSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(current.paused_at).getTime()) / 1000)
  );

  const { data, error } = await supabase
    .from("focus_sessions")
    .update({
      status: "running",
      paused_at: null,
      accumulated_pause_seconds: (current.accumulated_pause_seconds ?? 0) + pauseSeconds,
    })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/focus");
  return { success: true, data: data as FocusSession };
}

export async function incrementInterruption(sessionId: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(sessionId);
  if (!idCheck.success) return { success: false, error: "Invalid session ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data: current } = await supabase
    .from("focus_sessions")
    .select("interruption_count")
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .single();

  if (!current) return { success: false, error: "Session not found." };

  const { error } = await supabase
    .from("focus_sessions")
    .update({ interruption_count: (current.interruption_count ?? 0) + 1 })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/focus");
  return { success: true };
}

export async function finishFocusSession(
  sessionId: string,
  notes?: string
): Promise<ActionResult<FocusSession>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(sessionId);
  if (!idCheck.success) return { success: false, error: "Invalid session ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data: current } = await supabase
    .from("focus_sessions")
    .select("*")
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .single();

  if (!current) return { success: false, error: "Session not found." };

  const now = new Date();
  let extraPause = 0;
  if (current.status === "paused" && current.paused_at) {
    extraPause = Math.max(
      0,
      Math.floor((now.getTime() - new Date(current.paused_at).getTime()) / 1000)
    );
  }

  const totalPause = (current.accumulated_pause_seconds ?? 0) + extraPause;
  const elapsedSeconds = calculateFocusElapsedSeconds(
    {
      ...current,
      accumulated_pause_seconds: totalPause,
      ended_at: now.toISOString(),
    },
    now
  );
  const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

  const { data, error } = await supabase
    .from("focus_sessions")
    .update({
      status: "completed",
      ended_at: now.toISOString(),
      paused_at: null,
      accumulated_pause_seconds: totalPause,
      notes: notes?.trim() || current.notes,
    })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  // Record a corresponding focus activity entry calculated from server timestamps
  await supabase.from("activity_entries").insert({
    workspace_id: ctx.workspaceId,
    goal_id: current.goal_id,
    task_id: current.task_id,
    title: notes?.trim() ? `Focus: ${notes.trim().slice(0, 120)}` : "Focus session",
    activity_type: "focus",
    status: "completed",
    activity_date: getLocalDateString(now, ctx.timezone),
    occurred_at: current.started_at,
    ended_at: now.toISOString(),
    duration_minutes: durationMinutes,
    source: "focus_timer",
  });

  revalidatePath("/focus");
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true, data: data as FocusSession };
}
