import { NextResponse } from "next/server";
import { z } from "zod";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  aiDraftActivitySchema,
  aiDraftMilestoneSchema,
  aiDraftTaskSchema,
  optionalUuidSchema,
} from "@/lib/validation/schemas";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

const confirmPayloadSchema = z.object({
  goal_id: optionalUuidSchema,
  drafts: z
    .array(
      z.discriminatedUnion("kind", [
        aiDraftActivitySchema,
        aiDraftTaskSchema,
        aiDraftMilestoneSchema,
      ])
    )
    .min(1, "Select at least one draft to confirm.")
    .max(12),
});

export async function POST(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = confirmPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid draft payload." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const rl = await checkDistributedRateLimit(supabase, "ai_confirm", 20, 60);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  let savedActivities = 0;
  let savedTasks = 0;
  let savedMilestones = 0;

  for (const draft of parsed.data.drafts) {
    if (draft.kind === "activity") {
      const { error } = await supabase.from("activity_entries").insert({
        workspace_id: ctx.workspaceId,
        goal_id: parsed.data.goal_id ?? null,
        title: draft.title,
        description: draft.description ?? null,
        activity_type: draft.activity_type,
        status: draft.status,
        activity_date: draft.activity_date,
        duration_minutes: draft.duration_minutes ?? null,
        occurred_at: new Date().toISOString(),
        source: "ai_chat",
        source_metadata: draft.confidence_note
          ? { confidence_note: draft.confidence_note }
          : null,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      savedActivities++;
    } else if (draft.kind === "task") {
      const { error } = await supabase.from("tasks").insert({
        workspace_id: ctx.workspaceId,
        goal_id: parsed.data.goal_id ?? null,
        title: draft.title,
        description: draft.description ?? null,
        priority: draft.priority,
        status: "todo",
        due_at: draft.due_date ? new Date(`${draft.due_date}T12:00:00Z`).toISOString() : null,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      savedTasks++;
    } else if (draft.kind === "milestone") {
      if (!parsed.data.goal_id) {
        return NextResponse.json(
          { error: "Please select a goal before saving milestone drafts." },
          { status: 400 }
        );
      }
      const { error } = await supabase.from("milestones").insert({
        workspace_id: ctx.workspaceId,
        goal_id: parsed.data.goal_id,
        title: draft.title,
        description: draft.description ?? null,
        due_date: draft.suggested_due_date ?? null,
        status: "pending",
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      savedMilestones++;
    }
  }

  return NextResponse.json({
    success: true,
    saved: {
      activities: savedActivities,
      tasks: savedTasks,
      milestones: savedMilestones,
    },
  });
}
