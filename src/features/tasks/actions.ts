"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createTaskSchema, updateTaskSchema, uuidSchema } from "@/lib/validation/schemas";
import type { ActionResult, Task } from "@/types/database";

export async function createTask(
  raw: Record<string, unknown>
): Promise<ActionResult<Task>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = createTaskSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid task data." };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const payload = {
    ...parsed.data,
    due_at: parsed.data.due_at ? new Date(parsed.data.due_at).toISOString() : null,
    completed_at:
      parsed.data.status === "completed" ? new Date().toISOString() : null,
    workspace_id: ctx.workspaceId,
  };

  const { data, error } = await supabase
    .from("tasks")
    .insert(payload)
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/my-day");
  return { success: true, data: data as Task };
}

export async function updateTask(
  raw: Record<string, unknown>
): Promise<ActionResult<Task>> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const parsed = updateTaskSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid task data." };
  }

  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const updates: Record<string, unknown> = { ...fields };
  if (fields.status === "completed") {
    updates.completed_at = new Date().toISOString();
  } else if (fields.status) {
    updates.completed_at = null;
  }
  if (fields.due_at !== undefined) {
    updates.due_at = fields.due_at ? new Date(fields.due_at).toISOString() : null;
  }

  const { data, error } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", id)
    .eq("workspace_id", ctx.workspaceId)
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/my-day");
  return { success: true, data: data as Task };
}

export async function toggleTaskComplete(
  taskId: string,
  completed: boolean
): Promise<ActionResult> {
  return updateTask({
    id: taskId,
    status: completed ? "completed" : "todo",
  }).then((r) => ({ success: r.success, error: r.error }));
}

export async function archiveTask(taskId: string): Promise<ActionResult> {
  const ctx = await getWorkspaceContext();
  if (!ctx) return { success: false, error: "Authentication required." };

  const idCheck = uuidSchema.safeParse(taskId);
  if (!idCheck.success) return { success: false, error: "Invalid task ID." };

  const supabase = await createClient();
  if (!supabase) return { success: false, error: "Database unavailable." };

  const { error } = await supabase
    .from("tasks")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", idCheck.data)
    .eq("workspace_id", ctx.workspaceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/my-day");
  return { success: true };
}
