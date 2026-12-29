"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  createJournalSchema,
  upsertDailyLogSchema,
  uuidSchema,
} from "@/lib/validation/schemas";
import type { ActionResult, JournalEntry } from "@/types/database";

export async function createJournalEntry(
  raw: Record<string, unknown>
): Promise<ActionResult<JournalEntry>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = createJournalSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid journal entry." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("journal_entries")
    .insert({
      ...parsed.data,
      workspace_id: ctx.workspaceId,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/journal");
  return { success: true, data: data as JournalEntry };
}

export async function deleteJournalEntry(entryId: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };
  const idCheck = uuidSchema.safeParse(entryId);
  if (!idCheck.success) return { success: false, error: "Invalid entry ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("journal_entries")
    .delete()
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/journal");
  return { success: true };
}

export async function upsertDailyLog(
  raw: Record<string, unknown>
): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = upsertDailyLogSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid check-in data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("daily_logs")
    .upsert(
      {
        ...parsed.data,
        workspace_id: ctx.workspaceId,
      },
      { onConflict: "workspace_id,log_date" }
    );

  if (error) return { success: false, error: error.message };

  if (parsed.data.mood_score || parsed.data.energy_score) {
    await supabase.from("mood_logs").insert({
      workspace_id: ctx.workspaceId,
      mood_score: parsed.data.mood_score ?? null,
      energy_score: parsed.data.energy_score ?? null,
      note: parsed.data.what_went_well ?? null,
      recorded_at: new Date().toISOString(),
    });
  }

  revalidatePath("/journal");
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  return { success: true };
}
