import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { logServerEvent } from "./logger";

export type RateLimitScope = "ai_extract" | "ai_confirm" | "workspace_export";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: string | null;
  backend: "postgres" | "unavailable";
  reason?: "limit_exceeded" | "backend_error";
}

/**
 * Distributed, multi-instance safe rate limiter backed by PostgreSQL
 * (`public.check_rate_limit(p_scope)` RPC from Migration 003).
 *
 * Limits are enforced strictly inside PostgreSQL per allowlisted scope:
 * - ai_extract: 15 requests / 60s
 * - ai_confirm: 20 requests / 60s
 * - workspace_export: 5 requests / 300s
 *
 * Fail-safe behavior:
 * - In production, any database/RPC error fails CLOSED (`allowed: false`) so
 *   an outage or misconfiguration cannot silently allow unlimited requests.
 * - Outside production, if Migration 003 has not been applied yet (PGRST202),
 *   a warning is logged so local development/E2E continues while surfacing the gap.
 */
export async function checkDistributedRateLimit(
  supabase: SupabaseClient,
  scope: RateLimitScope
): Promise<RateLimitResult> {
  try {
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_scope: scope,
    });

    if (error || !data) {
      const code = error?.code ?? "no_data";
      logServerEvent("warn", "rate_limit_rpc_unavailable", { scope, code });

      // Only permit temporary bypass in non-production when Migration 003 isn't applied yet
      if (code === "PGRST202" && process.env.NODE_ENV !== "production") {
        return {
          allowed: true,
          remaining: 0,
          resetAt: null,
          backend: "unavailable",
        };
      }

      return {
        allowed: false,
        remaining: 0,
        resetAt: null,
        backend: "unavailable",
        reason: "backend_error",
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    const allowed = Boolean(row?.allowed ?? false);
    return {
      allowed,
      remaining: Number(row?.remaining ?? 0),
      resetAt: typeof row?.reset_at === "string" ? row.reset_at : null,
      backend: "postgres",
      ...(allowed ? {} : { reason: "limit_exceeded" as const }),
    };
  } catch (err) {
    logServerEvent("error", "rate_limit_exception", {
      scope,
      message: err instanceof Error ? err.message : "unknown",
    });
    return {
      allowed: false,
      remaining: 0,
      resetAt: null,
      backend: "unavailable",
      reason: "backend_error",
    };
  }
}

export function rateLimitExceededResponse(result: RateLimitResult) {
  if (result.reason === "backend_error") {
    return NextResponse.json(
      {
        error: "Rate limiting service is temporarily unavailable. Please try again shortly.",
      },
      {
        status: 503,
        headers: {
          "Retry-After": "30",
        },
      }
    );
  }

  const retryAfter = result.resetAt
    ? Math.max(1, Math.ceil((new Date(result.resetAt).getTime() - Date.now()) / 1000))
    : 60;

  return NextResponse.json(
    {
      error: "Rate limit exceeded. Please wait before trying again.",
      reset_at: result.resetAt,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}
