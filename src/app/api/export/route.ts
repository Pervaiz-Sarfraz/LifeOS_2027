import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

const EXPORT_TABLES = [
  "life_categories",
  "goals",
  "milestones",
  "tasks",
  "habits",
  "habit_logs",
  "daily_logs",
  "activity_entries",
  "focus_sessions",
  "journal_entries",
  "mood_logs",
  "vision_items",
  "financial_goals",
  "savings_transactions",
  "income_entries",
  "expense_entries",
  "weekly_reviews",
  "calendar_events",
] as const;

export async function GET() {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const rl = await checkDistributedRateLimit(supabase, "workspace_export", 5, 300);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const payload: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    workspace: ctx.workspace,
    profile: ctx.profile,
    data: {},
  };

  const dataMap: Record<string, unknown[]> = {};
  for (const table of EXPORT_TABLES) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("workspace_id", ctx.workspaceId);
    if (error) {
      return NextResponse.json(
        { error: `Failed to export ${table}.` },
        { status: 500 }
      );
    }
    dataMap[table] = data ?? [];
  }
  payload.data = dataMap;

  const filename = `lifeos-export-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
