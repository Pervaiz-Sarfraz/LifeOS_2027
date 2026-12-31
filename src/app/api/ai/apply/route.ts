import { NextResponse } from "next/server";
import { z } from "zod";
import { createHash } from "node:crypto";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { applyDailyAnalysisSchema } from "@/lib/validation/schemas";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { logServerEvent } from "@/lib/security/logger";

const applyRequestSchema = applyDailyAnalysisSchema.extend({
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

  const parsed = applyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid confirmation payload." },
      { status: 400 }
    );
  }

  const { request_id: requestId, ...payload } = parsed.data;
  const requestHash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const { data: result, error } = await supabase.rpc("apply_ai_daily_analysis", {
    p_workspace_id: ctx.workspaceId,
    p_request_id: requestId,
    p_request_hash: requestHash,
    p_payload: payload,
  });

  if (error || !result?.response) {
    logServerEvent("error", "ai_daily_apply_failed", {
      code: error?.code ?? "missing_result",
      message: error?.message ?? "missing persistence response",
    });
    const requestConflict = error?.code === "22023";
    const clientInputError = ["22023", "22P02", "23503", "23514"].includes(error?.code ?? "");
    return NextResponse.json(
      {
        error: clientInputError
          ? requestConflict
            ? "No updates were saved. This request ID was reused or a linked record changed. Refresh and review the draft."
            : "No updates were saved. A linked record is no longer available. Refresh and review the draft."
          : "No updates were saved because of a temporary issue. Retry with the same request ID.",
        requestId,
      },
      { status: requestConflict ? 409 : clientInputError ? 400 : 500 }
    );
  }

  return NextResponse.json({
    ...(result.response as Record<string, unknown>),
    requestId,
    replayed: Boolean(result.replayed),
  });
}
