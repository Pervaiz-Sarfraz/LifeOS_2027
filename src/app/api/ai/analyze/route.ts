import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getAIProvider } from "@/lib/ai";
import { getLocalDateString } from "@/lib/date-utils";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { logServerEvent } from "@/lib/security/logger";
import type { WorkspaceAIContext } from "@/lib/ai/types";

const analyzeRequestSchema = z.object({
  transcript: z.string().trim().min(1, "Please provide a transcript or update.").max(12000),
  request_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const rl = await checkDistributedRateLimit(supabase, "ai_extract");
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const localDate = getLocalDateString(new Date(), ctx.timezone);
  const nowIso = new Date().toISOString();
  const requestHash = createHash("sha256")
    .update(JSON.stringify({ transcript: parsed.data.transcript }))
    .digest("hex");

  const { data: priorReceipt, error: receiptError } = await supabase
    .from("ai_request_receipts")
    .select("request_hash, response")
    .eq("workspace_id", ctx.workspaceId)
    .eq("operation", "analyze")
    .eq("request_id", parsed.data.request_id)
    .maybeSingle();
  if (receiptError) {
    logServerEvent("error", "ai_analysis_receipt_lookup_failed", {
      message: receiptError.message,
    });
    return NextResponse.json({ error: "Could not check the analysis request. Please retry." }, { status: 500 });
  }
  if (priorReceipt?.response) {
    if (priorReceipt.request_hash !== requestHash) {
      return NextResponse.json(
        { error: "This request ID belongs to a different transcript. Start a new analysis." },
        { status: 409 }
      );
    }
    return NextResponse.json({
      ...(priorReceipt.response as Record<string, unknown>),
      requestId: parsed.data.request_id,
      replayed: true,
    });
  }

  // Context-aware workspace retrieval (EXCLUDES journal entries & financial data by default!)
  const [
    { data: goals },
    { data: milestones },
    { data: tasks },
    { data: habits },
    { data: recentActivities },
    { data: upcomingEvents },
  ] = await Promise.all([
    supabase
      .from("goals")
      .select("id, title, status, progress_type, manual_progress")
      .eq("workspace_id", ctx.workspaceId)
      .is("archived_at", null)
      .limit(25),
    supabase
      .from("milestones")
      .select("id, goal_id, title, status, due_date")
      .eq("workspace_id", ctx.workspaceId)
      .limit(50),
    supabase
      .from("tasks")
      .select("id, title, priority, status, due_at, goal_id")
      .eq("workspace_id", ctx.workspaceId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("habits")
      .select("id, title, is_active")
      .eq("workspace_id", ctx.workspaceId)
      .is("archived_at", null)
      .limit(30),
    supabase
      .from("activity_entries")
      .select("title, activity_type, status, activity_date, duration_minutes")
      .eq("workspace_id", ctx.workspaceId)
      .order("activity_date", { ascending: false })
      .limit(25),
    supabase
      .from("calendar_events")
      .select("title, starts_at, ends_at")
      .eq("workspace_id", ctx.workspaceId)
      .gte("ends_at", nowIso)
      .order("starts_at", { ascending: true })
      .limit(15),
  ]);

  const workspaceContext: WorkspaceAIContext = {
    goals: goals ?? [],
    milestones: milestones ?? [],
    tasks: tasks ?? [],
    habits: habits ?? [],
    recentActivities: recentActivities ?? [],
    upcomingEvents: upcomingEvents ?? [],
  };

  const provider = getAIProvider();

  try {
    const analysis = await provider.analyzeDailyConversation({
      transcript: parsed.data.transcript,
      localDate,
      timezone: ctx.timezone,
      workspaceContext,
    });

    const { data: persisted, error: persistError } = await supabase.rpc(
      "persist_ai_analysis",
      {
        p_workspace_id: ctx.workspaceId,
        p_request_id: parsed.data.request_id,
        p_request_hash: requestHash,
        p_transcript: parsed.data.transcript,
        p_local_date: localDate,
        p_provider: provider.name,
        p_status: provider.getStatus(),
        p_analysis: analysis,
      }
    );
    if (persistError || !persisted?.response) {
      logServerEvent("error", "ai_analysis_persistence_failed", {
        provider: provider.name,
        message: persistError?.message ?? "missing persistence response",
      });
      return NextResponse.json(
        {
          error: persistError?.code === "22023"
            ? "This request ID belongs to a different transcript. Start a new analysis."
            : "Could not save the analysis. Retry using the same request ID.",
          requestId: parsed.data.request_id,
        },
        { status: persistError?.code === "22023" ? 409 : 500 }
      );
    }

    return NextResponse.json({
      ...(persisted.response as Record<string, unknown>),
      requestId: parsed.data.request_id,
      replayed: Boolean(persisted.replayed),
    });
  } catch (err) {
    logServerEvent("error", "ai_daily_analyze_failed", {
      provider: provider.name,
      message: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "AI analysis failed. Please try again or log manually.",
      },
      { status: 502 }
    );
  }
}
