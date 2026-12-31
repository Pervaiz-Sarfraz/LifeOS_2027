import { NextResponse } from "next/server";
import { z } from "zod";
import { createHash } from "node:crypto";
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
import { logServerEvent } from "@/lib/security/logger";

const confirmPayloadSchema = z.object({
  request_id: z.string().uuid(),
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

  const rl = await checkDistributedRateLimit(supabase, "ai_confirm");
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const confirmation = {
    goal_id: parsed.data.goal_id ?? null,
    drafts: parsed.data.drafts,
  };
  const requestHash = createHash("sha256").update(JSON.stringify(confirmation)).digest("hex");
  const { data: result, error } = await supabase.rpc("confirm_ai_drafts", {
    p_workspace_id: ctx.workspaceId,
    p_request_id: parsed.data.request_id,
    p_request_hash: requestHash,
    p_goal_id: parsed.data.goal_id ?? null,
    p_drafts: parsed.data.drafts,
  });

  if (error || !result?.response) {
    logServerEvent("error", "ai_quick_confirm_failed", {
      code: error?.code ?? "missing_result",
      message: error?.message ?? "missing persistence response",
    });
    const requestConflict = error?.code === "22023";
    const clientInputError = ["22023", "22P02", "23503", "23514"].includes(error?.code ?? "");
    return NextResponse.json(
      {
        error: clientInputError
          ? requestConflict
            ? "No drafts were saved. This request ID was reused or a linked record changed. Refresh and review the drafts."
            : "No drafts were saved. A linked record is no longer available. Refresh and review the drafts."
          : "No drafts were saved because of a temporary issue. Retry with the same request ID.",
        requestId: parsed.data.request_id,
      },
      { status: requestConflict ? 409 : clientInputError ? 400 : 500 }
    );
  }

  return NextResponse.json({
    ...(result.response as Record<string, unknown>),
    requestId: parsed.data.request_id,
    replayed: Boolean(result.replayed),
  });
}
