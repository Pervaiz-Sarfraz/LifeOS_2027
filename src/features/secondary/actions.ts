"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  createFinancialGoalSchema,
  createSavingsTransactionSchema,
  createFinanceEntrySchema,
  createVisionItemSchema,
  createCalendarEventSchema,
  upsertReviewSchema,
  profileUpdateSchema,
  uuidSchema,
} from "@/lib/validation/schemas";
import { safeTimezone } from "@/lib/date-utils";
import {
  createGoogleEvent,
  deleteGoogleEvent,
  getActiveGoogleBundle,
  updateGoogleEvent,
} from "@/lib/google/calendar";
import type { ActionResult } from "@/types/database";

// --- Finance ---
export async function createFinancialGoal(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = createFinancialGoalSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };
  const { error } = await supabase.from("financial_goals").insert({ ...parsed.data, workspace_id: ctx.workspaceId });
  if (error) return { success: false, error: error.message };
  revalidatePath("/finance");
  return { success: true };
}

export async function recordSavingsTransaction(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = createSavingsTransactionSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase.from("savings_transactions").insert({ ...parsed.data, workspace_id: ctx.workspaceId });
  if (error) return { success: false, error: error.message };

  // Update financial_goal current_amount from actual transaction delta
  const { data: goal } = await supabase
    .from("financial_goals")
    .select("current_amount")
    .eq("id", parsed.data.financial_goal_id)
    .eq("workspace_id", ctx.workspaceId)
    .single();
  if (goal) {
    const prev = Number(goal.current_amount ?? 0);
    const delta = parsed.data.transaction_type === "deposit" ? parsed.data.amount : -parsed.data.amount;
    const { error: updateError } = await supabase
      .from("financial_goals")
      .update({ current_amount: Math.max(0, prev + delta) })
      .eq("id", parsed.data.financial_goal_id)
      .eq("workspace_id", ctx.workspaceId);
    if (updateError) return { success: false, error: updateError.message };
  }
  revalidatePath("/finance");
  return { success: true };
}

export async function createFinanceEntry(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = createFinanceEntrySchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };
  const table = parsed.data.entry_kind === "income" ? "income_entries" : "expense_entries";
  const { entry_kind: _, ...fields } = parsed.data;
  const { error } = await supabase.from(table).insert({ ...fields, workspace_id: ctx.workspaceId });
  if (error) return { success: false, error: error.message };
  revalidatePath("/finance");
  return { success: true };
}

// --- Vision Board ---
export async function createVisionItem(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = createVisionItemSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };
  const { error } = await supabase.from("vision_items").insert({ ...parsed.data, workspace_id: ctx.workspaceId });
  if (error) return { success: false, error: error.message };
  revalidatePath("/vision-board");
  return { success: true };
}

export async function archiveVisionItem(id: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) return { success: false, error: "Invalid ID." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };
  const { error } = await supabase
    .from("vision_items")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);
  if (error) return { success: false, error: error.message };
  revalidatePath("/vision-board");
  return { success: true };
}

// --- Calendar ---
export async function createCalendarEvent(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = createCalendarEventSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const pushToGoogle = Boolean(raw.push_to_google);
  let provider: "internal" | "google" = "internal";
  let providerEventId: string | null = null;
  let syncMetadata: Record<string, unknown> | null = null;

  if (pushToGoogle) {
    try {
      const { bundle } = await getActiveGoogleBundle(supabase, ctx.workspaceId);
      const calendarId = bundle.calendar_id || "primary";
      const created = await createGoogleEvent(bundle.access_token, calendarId, {
        title: parsed.data.title,
        description: parsed.data.description,
        starts_at: parsed.data.starts_at,
        ends_at: parsed.data.ends_at,
        all_day: parsed.data.all_day,
      });
      provider = "google";
      providerEventId = created.id;
      syncMetadata = {
        calendar_id: calendarId,
        html_link: created.htmlLink ?? null,
        etag: created.etag ?? null,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "Could not create Google Calendar event.",
      };
    }
  }

  const { error } = await supabase.from("calendar_events").insert({
    ...parsed.data,
    starts_at: new Date(parsed.data.starts_at).toISOString(),
    ends_at: new Date(parsed.data.ends_at).toISOString(),
    provider,
    provider_event_id: providerEventId,
    sync_metadata: syncMetadata,
    workspace_id: ctx.workspaceId,
  });
  if (error) return { success: false, error: error.message };
  revalidatePath("/calendar");
  return { success: true };
}

export async function updateCalendarEvent(
  id: string,
  raw: Record<string, unknown>
): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) return { success: false, error: "Invalid event ID." };
  const parsed = createCalendarEventSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data: existing } = await supabase
    .from("calendar_events")
    .select("id, provider, provider_event_id, sync_metadata")
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .single();

  if (!existing) return { success: false, error: "Event not found." };

  if (existing.provider === "google" && existing.provider_event_id) {
    try {
      const { bundle } = await getActiveGoogleBundle(supabase, ctx.workspaceId);
      const meta = (existing.sync_metadata ?? {}) as { calendar_id?: string };
      const calendarId = meta.calendar_id || bundle.calendar_id || "primary";
      await updateGoogleEvent(bundle.access_token, calendarId, existing.provider_event_id, {
        title: parsed.data.title,
        description: parsed.data.description,
        starts_at: parsed.data.starts_at,
        ends_at: parsed.data.ends_at,
        all_day: parsed.data.all_day,
      });
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "Could not update Google Calendar event.",
      };
    }
  }

  const { error } = await supabase
    .from("calendar_events")
    .update({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      starts_at: new Date(parsed.data.starts_at).toISOString(),
      ends_at: new Date(parsed.data.ends_at).toISOString(),
      all_day: parsed.data.all_day,
    })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/calendar");
  return { success: true };
}

export async function deleteCalendarEvent(id: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) return { success: false, error: "Invalid event ID." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data: existing } = await supabase
    .from("calendar_events")
    .select("id, provider, provider_event_id, sync_metadata")
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId)
    .single();

  if (!existing) return { success: false, error: "Event not found." };

  if (existing.provider === "google" && existing.provider_event_id) {
    try {
      const { bundle } = await getActiveGoogleBundle(supabase, ctx.workspaceId);
      const meta = (existing.sync_metadata ?? {}) as { calendar_id?: string };
      const calendarId = meta.calendar_id || bundle.calendar_id || "primary";
      await deleteGoogleEvent(bundle.access_token, calendarId, existing.provider_event_id);
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "Could not delete Google Calendar event.",
      };
    }
  }

  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/calendar");
  return { success: true };
}

// --- Reviews ---
export async function upsertReview(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = upsertReviewSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };
  const { error } = await supabase
    .from("weekly_reviews")
    .upsert(
      { ...parsed.data, workspace_id: ctx.workspaceId },
      { onConflict: "workspace_id,review_type,period_start" }
    );
  if (error) return { success: false, error: error.message };
  revalidatePath("/reviews");
  return { success: true };
}

// --- Settings ---
export async function updateProfileSettings(raw: Record<string, unknown>): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.display_name ?? null,
      timezone: safeTimezone(parsed.data.timezone),
      ai_enabled: parsed.data.ai_enabled ?? false,
      ai_include_journal: parsed.data.ai_include_journal ?? false,
      ai_include_finance: parsed.data.ai_include_finance ?? false,
    })
    .eq("id", ctx.userId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: true };
}
