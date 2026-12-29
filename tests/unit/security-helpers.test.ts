import { describe, it, expect, vi } from "vitest";
import { logServerEvent } from "@/lib/security/logger";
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
});
