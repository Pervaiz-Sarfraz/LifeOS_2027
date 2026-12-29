import { NextResponse } from "next/server";
import { z } from "zod";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getAIProvider } from "@/lib/ai";
import { getLocalDateString } from "@/lib/date-utils";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

const extractRequestSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(2000),
  mode: z
    .enum(["auto", "activity", "task", "goal_breakdown", "daily_plan", "summary"])
    .default("auto"),
});

export async function POST(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const supabase = await createClient();
  if (supabase) {
    const rl = await checkDistributedRateLimit(supabase, "ai_extract", 15, 60);
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl);
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const localDate = getLocalDateString(new Date(), ctx.timezone);
  const provider = getAIProvider();

  // Privacy: Send ONLY minimal task-specific context.
  // Journal entries, mood notes, and financial records are NEVER included by default.
  const minimalContext: {
    goals?: Array<{ id: string; title: string }>;
    tasks?: Array<{ id: string; title: string; priority: string; status: string }>;
    activitiesToday?: Array<{ title: string; duration_minutes: number | null; status: string }>;
  } = {};

  if (parsed.data.mode === "daily_plan" || parsed.data.mode === "summary") {
    const supabase = await createClient();
    if (supabase) {
      const [{ data: goals }, { data: tasks }, { data: activities }] = await Promise.all([
        supabase
          .from("goals")
          .select("id, title")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .limit(10),
        supabase
          .from("tasks")
          .select("id, title, priority, status")
          .eq("workspace_id", ctx.workspaceId)
          .is("archived_at", null)
          .limit(20),
        supabase
          .from("activity_entries")
          .select("title, duration_minutes, status")
          .eq("workspace_id", ctx.workspaceId)
          .eq("activity_date", localDate)
          .limit(20),
      ]);
      minimalContext.goals = goals ?? [];
      minimalContext.tasks = tasks ?? [];
      minimalContext.activitiesToday = activities ?? [];
    }
  }

  try {
    const result = await provider.extractStructured({
      message: parsed.data.message,
      localDate,
      timezone: ctx.timezone,
      mode: parsed.data.mode,
      context: minimalContext,
    });

    return NextResponse.json({
      provider: provider.name,
      status: provider.getStatus(),
      result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "AI extraction failed. Please try manual entry.",
      },
      { status: 502 }
    );
  }
}
