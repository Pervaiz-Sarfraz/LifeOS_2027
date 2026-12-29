import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { logServerEvent } from "./logger";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: string | null;
  backend: "postgres" | "unavailable";
}

/**
 * Distributed, multi-instance safe rate limiter backed by PostgreSQL
 * (`public.check_rate_limit` RPC from migration 003).
 *
 * Does NOT fall back to an unreliable per-process in-memory Map.
 * If migration 003 has not been applied yet, logs a warning and returns
 * `backend: "unavailable"` so the app remains usable while surfacing the gap.
 */
export async function checkDistributedRateLimit(
  supabase: SupabaseClient,
  scope: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  try {
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_scope: scope,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    });

    if (error || !data) {
      logServerEvent("warn", "rate_limit_rpc_unavailable", {
        scope,
        code: error?.code ?? "no_data",
      });
      return {
        allowed: true,
        remaining: maxRequests,
        resetAt: null,
        backend: "unavailable",
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      allowed: Boolean(row?.allowed ?? true),
      remaining: Number(row?.remaining ?? 0),
      resetAt: typeof row?.reset_at === "string" ? row.reset_at : null,
      backend: "postgres",
    };
  } catch (err) {
    logServerEvent("warn", "rate_limit_exception", {
      scope,
      message: err instanceof Error ? err.message : "unknown",
    });
    return {
      allowed: true,
      remaining: maxRequests,
      resetAt: null,
      backend: "unavailable",
    };
  }
}

export function rateLimitExceededResponse(result: RateLimitResult) {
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
