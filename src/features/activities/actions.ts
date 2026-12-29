"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createActivitySchema, uuidSchema } from "@/lib/validation/schemas";
import type { ActionResult, ActivityEntry } from "@/types/database";

export async function createActivity(
  raw: Record<string, unknown>
): Promise<ActionResult<ActivityEntry>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = createActivitySchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid activity data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("activity_entries")
    .insert({
      ...parsed.data,
      occurred_at: parsed.data.occurred_at
        ? new Date(parsed.data.occurred_at).toISOString()
        : new Date().toISOString(),
      ended_at: parsed.data.ended_at
        ? new Date(parsed.data.ended_at).toISOString()
        : null,
      workspace_id: ctx.workspaceId,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true, data: data as ActivityEntry };
}

export async function updateActivityStatus(
  id: string,
  status: "planned" | "completed" | "not_completed"
): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) return { success: false, error: "Invalid activity ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("activity_entries")
    .update({ status })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteActivity(id: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) return { success: false, error: "Invalid activity ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("activity_entries")
    .delete()
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/my-day");
  revalidatePath("/dashboard");
  return { success: true };
}
