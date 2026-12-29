import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logServerEvent } from "@/lib/security/logger";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { createCalendarEventSchema } from "@/lib/validation/schemas";

describe("Security & validation hardening", () => {
  it("redacts sensitive keys in structured server logs", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logServerEvent("info", "test_event", {
      scope: "ai_extract",
      api_key: "super-secret-value",
      password: "do-not-log-password",
      authorization: "Bearer secret-token",
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const logged = spy.mock.calls[0]?.[0] as string;
    expect(logged).toContain("[REDACTED]");
    expect(logged).not.toContain("super-secret-value");
    expect(logged).not.toContain("do-not-log-password");
    expect(logged).not.toContain("Bearer secret-token");
    spy.mockRestore();
  });

  it("rejects calendar events where end time is before start time", () => {
    const invalid = createCalendarEventSchema.safeParse({
      title: "Invalid Block",
      starts_at: "2027-01-10T14:00:00Z",
      ends_at: "2027-01-10T12:00:00Z",
    });
    expect(invalid.success).toBe(false);

    const valid = createCalendarEventSchema.safeParse({
      title: "Valid Block",
      starts_at: "2027-01-10T10:00:00Z",
      ends_at: "2027-01-10T11:00:00Z",
    });
    expect(valid.success).toBe(true);
  });

  it("allows request when check_rate_limit RPC returns allowed=true", async () => {
    const mockClient = {
      rpc: vi.fn().mockResolvedValue({
        data: [{ allowed: true, remaining: 14, reset_at: "2027-01-01T00:01:00Z" }],
        error: null,
      }),
    } as unknown as SupabaseClient;

    const res = await checkDistributedRateLimit(mockClient, "ai_extract");
    expect(mockClient.rpc).toHaveBeenCalledWith("check_rate_limit", {
      p_scope: "ai_extract",
    });
    expect(res.allowed).toBe(true);
    expect(res.remaining).toBe(14);
    expect(res.backend).toBe("postgres");
  });

  it("returns HTTP 429 with Retry-After when limit is exceeded", async () => {
    const futureReset = new Date(Date.now() + 45_000).toISOString();
    const mockClient = {
      rpc: vi.fn().mockResolvedValue({
        data: [{ allowed: false, remaining: 0, reset_at: futureReset }],
        error: null,
      }),
    } as unknown as SupabaseClient;

    const res = await checkDistributedRateLimit(mockClient, "workspace_export");
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe("limit_exceeded");

    const httpRes = rateLimitExceededResponse(res);
    expect(httpRes.status).toBe(429);
    expect(httpRes.headers.get("Retry-After")).toBeTruthy();
    expect(httpRes.headers.get("X-RateLimit-Remaining")).toBe("0");
  });

  it("fails closed with HTTP 503 on database errors and exceptions", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const dbErrClient = {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { code: "08006", message: "connection failure" },
      }),
    } as unknown as SupabaseClient;

    const dbRes = await checkDistributedRateLimit(dbErrClient, "ai_extract");
    expect(dbRes.allowed).toBe(false);
    expect(dbRes.reason).toBe("backend_error");
    expect(rateLimitExceededResponse(dbRes).status).toBe(503);

    const throwClient = {
      rpc: vi.fn().mockRejectedValue(new Error("socket hang up")),
    } as unknown as SupabaseClient;

    const throwRes = await checkDistributedRateLimit(throwClient, "ai_confirm");
    expect(throwRes.allowed).toBe(false);
    expect(throwRes.reason).toBe("backend_error");
    expect(rateLimitExceededResponse(throwRes).status).toBe(503);

    warnSpy.mockRestore();
    errSpy.mockRestore();
  });
});
