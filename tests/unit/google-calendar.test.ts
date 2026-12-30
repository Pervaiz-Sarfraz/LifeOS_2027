import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  createOAuthState,
  decryptSecret,
  encryptSecret,
  verifyOAuthState,
} from "@/lib/security/crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildGoogleAuthUrl,
  createGoogleEvent,
  deleteGoogleEvent,
  exchangeCodeForTokens,
  getActiveGoogleBundle,
  GOOGLE_CALENDAR_SCOPES,
  listGoogleCalendars,
  listGoogleEvents,
  refreshGoogleAccessToken,
  updateGoogleEvent,
  withGoogleCalendarAuth,
} from "@/lib/google/calendar";

const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("Token encryption & OAuth state CSRF protection", () => {
  beforeEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY;
  });

  afterEach(() => {
    delete process.env.TOKEN_ENCRYPTION_KEY;
    vi.restoreAllMocks();
  });

  it("encrypts and decrypts OAuth tokens cleanly with AES-256-GCM", () => {
    const original = JSON.stringify({
      access_token: "ya29.fake-access",
      refresh_token: "1//fake-refresh",
    });
    const encrypted = encryptSecret(original);
    expect(encrypted).not.toContain("fake-access");
    expect(encrypted).not.toContain("fake-refresh");
    expect(encrypted.split(".")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(original);
  });

  it("rejects tampered ciphertext and missing encryption key", () => {
    const encrypted = encryptSecret("sensitive-token");
    const tampered = `${encrypted.slice(0, -2)}AA`;
    expect(() => decryptSecret(tampered)).toThrow();

    delete process.env.TOKEN_ENCRYPTION_KEY;
    expect(() => encryptSecret("x")).toThrow(/TOKEN_ENCRYPTION_KEY/);
  });

  it("verifies valid OAuth state and rejects CSRF, replay, wrong user, and expired states", () => {
    const { state, nonce } = createOAuthState("user-1", "ws-1");
    const verified = verifyOAuthState(state, nonce, "user-1", "ws-1");
    expect(verified.userId).toBe("user-1");
    expect(verified.workspaceId).toBe("ws-1");

    // Nonce mismatch (CSRF / replay)
    expect(() => verifyOAuthState(state, "wrong-nonce", "user-1", "ws-1")).toThrow(/nonce/i);
    // Wrong user
    expect(() => verifyOAuthState(state, nonce, "user-2", "ws-1")).toThrow(/match/i);
    // Wrong workspace
    expect(() => verifyOAuthState(state, nonce, "user-1", "ws-2")).toThrow(/match/i);
    // Expired (> 10 min)
    expect(() =>
      verifyOAuthState(state, nonce, "user-1", "ws-1", Date.now() + 11 * 60 * 1000)
    ).toThrow(/expired/i);
    // Tampered signature
    expect(() => verifyOAuthState(`${state}x`, nonce, "user-1", "ws-1")).toThrow(/signature/i);
  });
});

describe("Google Calendar OAuth & REST client (mocked fetch)", () => {
  beforeEach(() => {
    process.env.GOOGLE_CLIENT_ID = "test-client-id";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    process.env.GOOGLE_REDIRECT_URI = "http://localhost:3000/api/calendar/google/callback";
  });

  afterEach(() => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_REDIRECT_URI;
    vi.restoreAllMocks();
  });

  it("builds authorization URL with minimal required scopes and offline consent", () => {
    const url = new URL(buildGoogleAuthUrl("signed-state"));
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("client_id")).toBe("test-client-id");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent");
    expect(url.searchParams.get("state")).toBe("signed-state");
    expect(url.searchParams.get("scope")).toBe(GOOGLE_CALENDAR_SCOPES.join(" "));
  });

  it("exchanges authorization code and refreshes access token", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "acc-1",
            refresh_token: "ref-1",
            expires_in: 3600,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "acc-2",
            expires_in: 3600,
          }),
          { status: 200 }
        )
      );

    const bundle = await exchangeCodeForTokens("auth-code-123");
    expect(bundle.access_token).toBe("acc-1");
    expect(bundle.refresh_token).toBe("ref-1");

    const refreshed = await refreshGoogleAccessToken("ref-1");
    expect(refreshed.access_token).toBe("acc-2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("performs list, create, update, and delete Google Calendar event operations", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: [{ id: "primary", summary: "Main", primary: true }] }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: [{ id: "ev-1", summary: "Standup" }] }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "ev-2", summary: "Deep Work" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "ev-2", summary: "Deep Work v2" }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const cals = await listGoogleCalendars("tok");
    expect(cals[0]?.id).toBe("primary");

    const events = await listGoogleEvents("tok", "primary");
    expect(events[0]?.id).toBe("ev-1");

    const created = await createGoogleEvent("tok", "primary", {
      title: "Deep Work",
      starts_at: "2027-01-10T10:00:00Z",
      ends_at: "2027-01-10T11:00:00Z",
    });
    expect(created.id).toBe("ev-2");

    const updated = await updateGoogleEvent("tok", "primary", "ev-2", {
      title: "Deep Work v2",
      starts_at: "2027-01-10T10:00:00Z",
      ends_at: "2027-01-10T12:00:00Z",
    });
    expect(updated.summary).toBe("Deep Work v2");

    await expect(deleteGoogleEvent("tok", "primary", "ev-2")).resolves.toBeUndefined();
  });

  it("handles 401 revoked token and 429 rate-limit errors clearly", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(new Response("Too Many Requests", { status: 429 }));

    await expect(listGoogleCalendars("bad-tok")).rejects.toThrow(/revoked|expired/i);
    await expect(listGoogleEvents("tok", "primary")).rejects.toThrow(/rate limit/i);
  });

  it("distinguishes Google 403 accessNotConfigured and insufficientPermissions", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { errors: [{ reason: "accessNotConfigured" }] },
          }),
          { status: 403 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { errors: [{ reason: "insufficientPermissions" }] },
          }),
          { status: 403 }
        )
      );

    await expect(listGoogleCalendars("tok")).rejects.toThrow(/not enabled/i);
    await expect(listGoogleCalendars("tok")).rejects.toThrow(/insufficient/i);
  });

  it("preserves calendar_id and rotates refresh_token during token refresh", async () => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY;
    const expiredEncrypted = encryptSecret(
      JSON.stringify({
        access_token: "old-acc",
        refresh_token: "old-ref",
        expires_at: Date.now() - 1000,
        calendar_id: "work@group.calendar.google.com",
      })
    );

    const updateEq2 = vi.fn().mockResolvedValue({ error: null });
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const updateMock = vi.fn().mockReturnValue({ eq: updateEq1 });
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: "conn-1", token_reference: expiredEncrypted, status: "connected" },
                error: null,
              }),
            }),
          }),
        }),
        update: updateMock,
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "new-acc",
          refresh_token: "new-ref",
          expires_in: 3600,
        }),
        { status: 200 }
      )
    );

    const { bundle } = await getActiveGoogleBundle(mockSupabase, "ws-1");
    expect(bundle.access_token).toBe("new-acc");
    expect(bundle.refresh_token).toBe("new-ref");
    expect(bundle.calendar_id).toBe("work@group.calendar.google.com");

    const savedPayload = updateMock.mock.calls[0]?.[0] as {
      token_reference: string;
      status: string;
    };
    const savedBundle = JSON.parse(decryptSecret(savedPayload.token_reference));
    expect(savedBundle.refresh_token).toBe("new-ref");
    expect(savedBundle.calendar_id).toBe("work@group.calendar.google.com");
    expect(savedPayload.status).toBe("connected");
    delete process.env.TOKEN_ENCRYPTION_KEY;
  });

  it("marks connection error when refresh_token is missing or invalid_grant occurs", async () => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY;
    const noRefEncrypted = encryptSecret(
      JSON.stringify({
        access_token: "old-acc",
        expires_at: Date.now() - 1000,
      })
    );

    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    });
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: "conn-1", token_reference: noRefEncrypted, status: "connected" },
                error: null,
              }),
            }),
          }),
        }),
        update: updateMock,
      }),
    } as unknown as SupabaseClient;

    await expect(getActiveGoogleBundle(mockSupabase, "ws-1")).rejects.toThrow(/no refresh token/i);
    expect(updateMock).toHaveBeenCalledWith({ status: "error" });
    delete process.env.TOKEN_ENCRYPTION_KEY;
  });

  it("withGoogleCalendarAuth retries once on 401 after refreshing token", async () => {
    process.env.TOKEN_ENCRYPTION_KEY = TEST_KEY;
    const validEncrypted = encryptSecret(
      JSON.stringify({
        access_token: "stale-acc",
        refresh_token: "ref-1",
        expires_at: Date.now() + 600_000,
        calendar_id: "primary",
      })
    );

    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: "conn-1", token_reference: validEncrypted, status: "connected" },
                error: null,
              }),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "fresh-acc", expires_in: 3600 }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: "ev-99", summary: "Recovered" }] }), {
          status: 200,
        })
      );

    const events = await withGoogleCalendarAuth(mockSupabase, "ws-1", (b) =>
      listGoogleEvents(b.access_token, b.calendar_id || "primary")
    );
    expect(events[0]?.id).toBe("ev-99");
    delete process.env.TOKEN_ENCRYPTION_KEY;
  });
});
