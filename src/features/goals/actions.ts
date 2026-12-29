"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  createGoalSchema,
  updateGoalSchema,
  createMilestoneSchema,
  uuidSchema,
} from "@/lib/validation/schemas";
import type { ActionResult, Goal, Milestone } from "@/types/database";

export async function createGoal(
  raw: Record<string, unknown>
): Promise<ActionResult<Goal>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = createGoalSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid goal data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("goals")
    .insert({
      ...parsed.data,
      workspace_id: ctx.workspaceId,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/goals");
  revalidatePath("/dashboard");
  return { success: true, data: data as Goal };
}

export async function updateGoal(
  raw: Record<string, unknown>
): Promise<ActionResult<Goal>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = updateGoalSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid goal data." };
  }

  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("goals")
    .update(fields)
    .eq("id", id)
    .eq("workspace_id", ctx.workspaceId)
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/goals");
  revalidatePath("/dashboard");
  return { success: true, data: data as Goal };
}

export async function archiveGoal(goalId: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const idCheck = uuidSchema.safeParse(goalId);
  if (!idCheck.success) return { success: false, error: "Invalid goal ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("goals")
    .update({ status: "archived", archived_at: new Date().toISOString() })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/goals");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createMilestone(
  raw: Record<string, unknown>
): Promise<ActionResult<Milestone>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = createMilestoneSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid milestone data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { data, error } = await supabase
    .from("milestones")
    .insert({
      ...parsed.data,
      workspace_id: ctx.workspaceId,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/goals");
  revalidatePath("/dashboard");
  return { success: true, data: data as Milestone };
}

export async function toggleMilestone(
  milestoneId: string,
  completed: boolean
): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const idCheck = uuidSchema.safeParse(milestoneId);
  if (!idCheck.success) return { success: false, error: "Invalid milestone ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("milestones")
    .update({
      status: completed ? "completed" : "pending",
      completed_at: completed ? new Date().toISOString() : null,
    })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/goals");
  revalidatePath("/dashboard");
  return { success: true };
}
