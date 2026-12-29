"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createHabitSchema, logHabitSchema, uuidSchema } from "@/lib/validation/schemas";
import type { ActionResult, Habit } from "@/types/database";

export async function createHabit(
  raw: Record<string, unknown>
): Promise<ActionResult<Habit>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = createHabitSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid habit data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("habits")
    .insert({
      ...parsed.data,
      workspace_id: ctx.workspaceId,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/habits");
  revalidatePath("/dashboard");
  return { success: true, data: data as Habit };
}

export async function logHabitCompletion(
  raw: Record<string, unknown>
): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = logHabitSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid log data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("habit_logs")
    .upsert(
      {
        ...parsed.data,
        workspace_id: ctx.workspaceId,
      },
      { onConflict: "habit_id,log_date" }
    );

  if (error) return { success: false, error: error.message };
  revalidatePath("/habits");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true };
}

export async function archiveHabit(habitId: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const idCheck = uuidSchema.safeParse(habitId);
  if (!idCheck.success) return { success: false, error: "Invalid habit ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  // Archiving preserves historical habit_logs intact
  const { error } = await supabase
    .from("habits")
    .update({ is_active: false, archived_at: new Date().toISOString() })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/habits");
  revalidatePath("/dashboard");
  return { success: true };
}
