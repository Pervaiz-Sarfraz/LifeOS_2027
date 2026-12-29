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
  const { error } = await supabase.from("calendar_events").insert({
    ...parsed.data,
    starts_at: new Date(parsed.data.starts_at).toISOString(),
    ends_at: new Date(parsed.data.ends_at).toISOString(),
    provider: "internal",
    workspace_id: ctx.workspaceId,
  });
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
