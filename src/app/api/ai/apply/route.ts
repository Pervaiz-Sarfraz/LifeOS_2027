import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { applyDailyAnalysisSchema } from "@/lib/validation/schemas";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const rl = await checkDistributedRateLimit(supabase, "ai_confirm");
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = applyDailyAnalysisSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid confirmation payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const stats = {
    completed_tasks: 0,
    new_tasks: 0,
    updated_tasks: 0,
    goals_updated: 0,
    goals_created: 0,
    milestones_updated: 0,
    habits_logged: 0,
    activities_logged: 0,
    wellness_saved: false,
  };
  const errors: string[] = [];
  const nowIso = new Date().toISOString();

  // 1. Completed tasks (preserve history — mark completed, NEVER delete)
  for (const t of input.completed_tasks) {
    if (t.matched_task_id) {
      const { error } = await supabase
        .from("tasks")
        .update({ status: "completed", completed_at: nowIso })
        .eq("id", t.matched_task_id)
        .eq("workspace_id", ctx.workspaceId);
      if (error) errors.push(`Complete task failed: ${t.title}`);
      else stats.completed_tasks++;
    } else {
      const { error } = await supabase.from("tasks").insert({
        workspace_id: ctx.workspaceId,
        goal_id: t.goal_id ?? null,
        title: t.title,
        status: "completed",
        completed_at: nowIso,
        notes: t.note ?? "Completed via AI daily update.",
      });
      if (error) errors.push(`Record completed task failed: ${t.title}`);
      else stats.completed_tasks++;
    }
  }

  // 2. New tasks (deduplicate against active open tasks in this workspace)
  const { data: existingOpenTasks } = await supabase
    .from("tasks")
    .select("title")
    .eq("workspace_id", ctx.workspaceId)
    .is("archived_at", null)
    .neq("status", "completed");
  const openTitles = new Set(
    (existingOpenTasks ?? []).map((row) => row.title.trim().toLowerCase())
  );

  for (const t of input.new_tasks) {
    const normalized = t.title.trim().toLowerCase();
    if (openTitles.has(normalized)) {
      continue; // Prevent duplicate open task creation
    }
    const { error } = await supabase.from("tasks").insert({
      workspace_id: ctx.workspaceId,
      goal_id: t.goal_id ?? null,
      title: t.title,
      priority: t.priority,
      status: "todo",
      description: t.description ?? null,
      due_at: t.due_date ? new Date(`${t.due_date}T12:00:00Z`).toISOString() : null,
    });
    if (error) errors.push(`Create task failed: ${t.title}`);
    else {
      stats.new_tasks++;
      openTitles.add(normalized);
    }
  }

  // 3. Updated / postponed unfinished tasks
  for (const t of input.updated_tasks) {
    if (t.matched_task_id) {
      const { error } = await supabase
        .from("tasks")
        .update({
          status: t.status,
          due_at: t.new_due_date ? new Date(`${t.new_due_date}T12:00:00Z`).toISOString() : null,
          notes: t.reason ?? null,
        })
        .eq("id", t.matched_task_id)
        .eq("workspace_id", ctx.workspaceId);
      if (error) errors.push(`Update task failed: ${t.title}`);
      else stats.updated_tasks++;
    } else {
      // No existing task match — add as carried-forward todo so nothing is silently lost
      const { error } = await supabase.from("tasks").insert({
        workspace_id: ctx.workspaceId,
        title: t.title,
        status: "todo",
        due_at: t.new_due_date ? new Date(`${t.new_due_date}T12:00:00Z`).toISOString() : null,
        notes: t.reason ?? "Unfinished item carried forward.",
      });
      if (error) errors.push(`Carry forward task failed: ${t.title}`);
      else stats.updated_tasks++;
    }
  }

  // 4. Goals (update progress or create new with suggested milestones)
  for (const g of input.goal_progress) {
    if (g.action === "update_existing" && g.matched_goal_id) {
      const updates: Record<string, unknown> = {};
      if (typeof g.suggested_progress_percent === "number") {
        updates.manual_progress = Math.min(100, Math.max(0, g.suggested_progress_percent));
      }
      if (g.progress_delta_note) {
        updates.notes = g.progress_delta_note;
      }
      if (Object.keys(updates).length > 0) {
        const { error } = await supabase
          .from("goals")
          .update(updates)
          .eq("id", g.matched_goal_id)
          .eq("workspace_id", ctx.workspaceId);
        if (error) errors.push(`Goal update failed: ${g.title}`);
        else stats.goals_updated++;
      }
    } else {
      const { data: created, error } = await supabase
        .from("goals")
        .insert({
          workspace_id: ctx.workspaceId,
          title: g.title,
          description: g.progress_delta_note ?? null,
          progress_type: "milestones",
          status: "active",
        })
        .select("id")
        .single();
      if (error || !created?.id) {
        errors.push(`Create goal failed: ${g.title}`);
      } else {
        stats.goals_created++;
        if (g.suggested_milestones.length > 0) {
          await supabase.from("milestones").insert(
            g.suggested_milestones.map((mTitle, idx) => ({
              workspace_id: ctx.workspaceId,
              goal_id: created.id,
              title: mTitle,
              status: "pending",
              sort_order: idx + 1,
            }))
          );
        }
      }
    }
  }

  // 5. Milestones
  for (const m of input.milestones) {
    if (m.matched_milestone_id) {
      const { error } = await supabase
        .from("milestones")
        .update({
          status: m.status,
          completed_at: m.status === "completed" ? nowIso : null,
        })
        .eq("id", m.matched_milestone_id)
        .eq("workspace_id", ctx.workspaceId);
      if (error) errors.push(`Milestone update failed: ${m.title}`);
      else stats.milestones_updated++;
    } else if (m.goal_id) {
      const { error } = await supabase.from("milestones").insert({
        workspace_id: ctx.workspaceId,
        goal_id: m.goal_id,
        title: m.title,
        status: m.status,
        due_date: m.due_date ?? null,
        completed_at: m.status === "completed" ? nowIso : null,
      });
      if (error) errors.push(`Create milestone failed: ${m.title}`);
      else stats.milestones_updated++;
    }
  }

  // 6. Habits
  for (const h of input.habits) {
    if (!h.matched_habit_id) continue;
    const { error } = await supabase.from("habit_logs").upsert(
      {
        workspace_id: ctx.workspaceId,
        habit_id: h.matched_habit_id,
        log_date: h.log_date,
        completed: h.completed,
        notes: h.note ?? null,
      },
      { onConflict: "habit_id,log_date" }
    );
    if (error) errors.push(`Habit log failed: ${h.title}`);
    else stats.habits_logged++;
  }

  // 7. Activities
  for (const a of input.activities) {
    const { error } = await supabase.from("activity_entries").insert({
      workspace_id: ctx.workspaceId,
      goal_id: a.goal_id ?? null,
      title: a.title,
      activity_type: a.activity_type,
      status: a.status,
      activity_date: a.activity_date,
      duration_minutes: a.duration_minutes ?? null,
      description: a.description ?? null,
      occurred_at: nowIso,
      source: "ai_chat",
    });
    if (error) errors.push(`Activity log failed: ${a.title}`);
    else stats.activities_logged++;
  }

  // 8. Self-reported wellness (no medical diagnosis; only explicitly reported values)
  if (input.wellness) {
    const w = input.wellness;
    const noteParts = [
      w.sleep_hours !== null && w.sleep_hours !== undefined ? `Sleep: ${w.sleep_hours}h` : null,
      w.sleep_quality ? `Quality: ${w.sleep_quality}` : null,
      w.exercise_note ? `Exercise: ${w.exercise_note}` : null,
      w.physical_condition ? `Condition: ${w.physical_condition}` : null,
    ].filter(Boolean);

    if (w.energy_score || w.mood_score || noteParts.length > 0) {
      await supabase.from("daily_logs").upsert(
        {
          workspace_id: ctx.workspaceId,
          log_date: input.log_date,
          energy_score: w.energy_score ?? null,
          mood_score: w.mood_score ?? null,
          reflection: noteParts.length > 0 ? noteParts.join(" · ") : null,
        },
        { onConflict: "workspace_id,log_date" }
      );
      await supabase.from("mood_logs").insert({
        workspace_id: ctx.workspaceId,
        mood_score: w.mood_score ?? null,
        energy_score: w.energy_score ?? null,
        note: noteParts.join(" · ") || null,
        recorded_at: nowIso,
      });
      stats.wellness_saved = true;
    }
  }

  // 9. Update conversation history with confirmed action summary
  if (input.conversation_id) {
    await supabase.from("ai_messages").insert({
      workspace_id: ctx.workspaceId,
      conversation_id: input.conversation_id,
      role: "system",
      content: `Applied confirmed updates for ${input.log_date}.`,
      metadata: {
        kind: "daily_apply_result",
        status: "confirmed",
        applied: stats,
        rejected_count: input.rejected_count,
        error_count: errors.length,
      },
    });
  }

  return NextResponse.json({
    success: errors.length === 0,
    stats,
    errors,
  });
}
