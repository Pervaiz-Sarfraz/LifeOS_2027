import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { logServerEvent } from "@/lib/security/logger";

export const GOOGLE_CALENDAR_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
] as const;

export function hasRequiredCalendarScopes(scopeString: string | undefined | null): boolean {
  if (!scopeString) return false;
  const scopes = new Set(scopeString.split(/\s+/).filter(Boolean));
  const hasEvents =
    scopes.has("https://www.googleapis.com/auth/calendar.events") ||
    scopes.has("https://www.googleapis.com/auth/calendar");
  const hasList =
    scopes.has("https://www.googleapis.com/auth/calendar.calendarlist.readonly") ||
    scopes.has("https://www.googleapis.com/auth/calendar.readonly") ||
    scopes.has("https://www.googleapis.com/auth/calendar");
  return hasEvents && hasList;
}

export const OAUTH_NONCE_COOKIE = "lifeos_gcal_oauth_nonce";

export interface StoredGoogleTokenBundle {
  access_token: string;
  refresh_token?: string;
  expires_at: number; // epoch ms
  scope?: string;
  calendar_id?: string;
}

export interface GoogleCalendarSummary {
  id: string;
  summary: string;
  primary?: boolean;
  accessRole?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  status?: string;
  htmlLink?: string;
  etag?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export class GoogleApiError extends Error {
  readonly status: number;
  readonly reason: string | null;

  constructor(message: string, status: number, reason: string | null = null) {
    super(message);
    this.name = "GoogleApiError";
    this.status = status;
    this.reason = reason;
  }
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${appUrl}/api/calendar/google/callback`;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Google Calendar OAuth credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) are not configured."
    );
  }
  return { clientId, clientSecret, redirectUri };
}

export function buildGoogleAuthUrl(state: string): string {
  const { clientId, redirectUri } = getGoogleOAuthConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: GOOGLE_CALENDAR_SCOPES.join(" "),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string): Promise<StoredGoogleTokenBundle> {
  const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    logServerEvent("warn", "google_token_exchange_failed", {
      status: res.status,
      error_code: errBody.error ?? "unknown",
    });
    throw new GoogleApiError(
      `Google token exchange failed (${res.status}${errBody.error ? `: ${errBody.error}` : ""}).`,
      res.status,
      errBody.error ?? null
    );
  }
  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!data.access_token) {
    throw new Error("Google token response did not include an access token.");
  }

  const grantedScope = data.scope ?? "";
  logServerEvent("info", "google_token_exchange_ok", {
    has_refresh_token: Boolean(data.refresh_token),
    expires_in: data.expires_in ?? 3600,
    has_calendar_events_scope: grantedScope.includes("calendar.events") || grantedScope.includes("auth/calendar"),
  });

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope,
    calendar_id: "primary",
  };
}

export async function refreshGoogleAccessToken(
  refreshToken: string
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope?: string;
}> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    logServerEvent("warn", "google_token_refresh_http_error", {
      status: res.status,
      error_code: errBody.error ?? "unknown",
    });
    throw new GoogleApiError(
      `Google token refresh failed (${res.status}${errBody.error ? `: ${errBody.error}` : ""}).`,
      res.status,
      errBody.error ?? null
    );
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!data.access_token) {
    throw new Error("Google token refresh did not return an access token.");
  }

  logServerEvent("info", "google_token_refresh_ok", {
    rotated_refresh_token: Boolean(data.refresh_token),
    expires_in: data.expires_in ?? 3600,
  });

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope,
  };
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string | null> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { email?: string };
  return data.email ?? null;
}

export async function revokeGoogleToken(token: string): Promise<void> {
  try {
    await fetch(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
      { method: "POST" }
    );
  } catch {
    // Best-effort revocation
  }
}

async function googleCalendarFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }
  if (res.status === 429) {
    throw new GoogleApiError(
      "Google Calendar API rate limit reached. Please try again later.",
      429,
      "rateLimitExceeded"
    );
  }
  if (res.status === 401 || res.status === 403) {
    const errJson = (await res.json().catch(() => ({}))) as {
      error?: {
        message?: string;
        errors?: Array<{ reason?: string }>;
      };
    };
    const reason = errJson.error?.errors?.[0]?.reason ?? null;
    logServerEvent("warn", "google_calendar_api_auth_error", {
      status: res.status,
      reason: reason ?? "unknown",
    });

    if (res.status === 403 && (reason === "accessNotConfigured" || reason === "serviceDisabled")) {
      throw new GoogleApiError(
        "Google Calendar API is not enabled in your Google Cloud project. Enable it in Google Cloud Console and retry.",
        403,
        reason
      );
    }
    if (res.status === 403 && reason === "insufficientPermissions") {
      throw new GoogleApiError(
        "Google Calendar permissions are insufficient. Please disconnect and reconnect, granting Calendar access.",
        403,
        reason
      );
    }

    throw new GoogleApiError(
      "Google Calendar authorization expired or was revoked. Please reconnect.",
      res.status,
      reason
    );
  }
  if (!res.ok) {
    logServerEvent("warn", "google_calendar_api_error", { status: res.status });
    throw new GoogleApiError(`Google Calendar API error (${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

export async function listGoogleCalendars(
  accessToken: string
): Promise<GoogleCalendarSummary[]> {
  const data = await googleCalendarFetch<{ items?: GoogleCalendarSummary[] }>(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList",
    accessToken
  );
  return data.items ?? [];
}

export async function listGoogleEvents(
  accessToken: string,
  calendarId: string,
  timeMinIso?: string,
  timeMaxIso?: string
): Promise<GoogleCalendarEvent[]> {
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "100",
    timeMin: timeMinIso ?? new Date(Date.now() - 30 * 86_400_000).toISOString(),
    timeMax: timeMaxIso ?? new Date(Date.now() + 90 * 86_400_000).toISOString(),
  });
  const encodedId = encodeURIComponent(calendarId || "primary");
  const data = await googleCalendarFetch<{ items?: GoogleCalendarEvent[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodedId}/events?${params.toString()}`,
    accessToken
  );
  return data.items ?? [];
}

export async function createGoogleEvent(
  accessToken: string,
  calendarId: string,
  event: {
    title: string;
    description?: string | null;
    starts_at: string;
    ends_at: string;
    all_day?: boolean;
  }
): Promise<GoogleCalendarEvent> {
  const encodedId = encodeURIComponent(calendarId || "primary");
  const body = event.all_day
    ? {
        summary: event.title,
        description: event.description ?? undefined,
        start: { date: event.starts_at.slice(0, 10) },
        end: { date: event.ends_at.slice(0, 10) },
      }
    : {
        summary: event.title,
        description: event.description ?? undefined,
        start: { dateTime: new Date(event.starts_at).toISOString() },
        end: { dateTime: new Date(event.ends_at).toISOString() },
      };

  return googleCalendarFetch<GoogleCalendarEvent>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodedId}/events`,
    accessToken,
    { method: "POST", body: JSON.stringify(body) }
  );
}

export async function updateGoogleEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  event: {
    title: string;
    description?: string | null;
    starts_at: string;
    ends_at: string;
    all_day?: boolean;
  }
): Promise<GoogleCalendarEvent> {
  const encodedCal = encodeURIComponent(calendarId || "primary");
  const encodedEv = encodeURIComponent(eventId);
  const body = event.all_day
    ? {
        summary: event.title,
        description: event.description ?? undefined,
        start: { date: event.starts_at.slice(0, 10) },
        end: { date: event.ends_at.slice(0, 10) },
      }
    : {
        summary: event.title,
        description: event.description ?? undefined,
        start: { dateTime: new Date(event.starts_at).toISOString() },
        end: { dateTime: new Date(event.ends_at).toISOString() },
      };

  return googleCalendarFetch<GoogleCalendarEvent>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodedCal}/events/${encodedEv}`,
    accessToken,
    { method: "PATCH", body: JSON.stringify(body) }
  );
}

export async function deleteGoogleEvent(
  accessToken: string,
  calendarId: string,
  eventId: string
): Promise<void> {
  const encodedCal = encodeURIComponent(calendarId || "primary");
  const encodedEv = encodeURIComponent(eventId);
  await googleCalendarFetch<void>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodedCal}/events/${encodedEv}`,
    accessToken,
    { method: "DELETE" }
  );
}

/**
 * Loads, decrypts, and optionally force-refreshes the workspace's Google OAuth token bundle.
 * Always preserves calendar_id and rotated refresh tokens. Never returns tokens to browser clients.
 */
export async function getActiveGoogleBundle(
  supabase: SupabaseClient,
  workspaceId: string,
  options?: { forceRefresh?: boolean }
): Promise<{ bundle: StoredGoogleTokenBundle; connectionId: string }> {
  const { data: conn, error } = await supabase
    .from("calendar_connections")
    .select("id, token_reference, status")
    .eq("workspace_id", workspaceId)
    .eq("provider", "google")
    .single();

  if (error || !conn || !conn.token_reference || conn.status === "disconnected") {
    throw new Error("Google Calendar is not connected.");
  }

  let bundle: StoredGoogleTokenBundle;
  try {
    bundle = JSON.parse(decryptSecret(conn.token_reference)) as StoredGoogleTokenBundle;
  } catch {
    logServerEvent("warn", "google_token_decrypt_failed", { connection_id: conn.id });
    await supabase
      .from("calendar_connections")
      .update({ status: "error" })
      .eq("id", conn.id)
      .eq("workspace_id", workspaceId);
    throw new Error("Stored Google Calendar credentials could not be decrypted. Please reconnect.");
  }

  const needsRefresh =
    Boolean(options?.forceRefresh) || bundle.expires_at <= Date.now() + 60_000;

  if (needsRefresh) {
    if (!bundle.refresh_token) {
      logServerEvent("warn", "google_refresh_token_missing", { connection_id: conn.id });
      await supabase
        .from("calendar_connections")
        .update({ status: "error" })
        .eq("id", conn.id)
        .eq("workspace_id", workspaceId);
      throw new Error("Google Calendar session expired (no refresh token). Please reconnect.");
    }

    try {
      const refreshed = await refreshGoogleAccessToken(bundle.refresh_token);
      bundle = {
        ...bundle,
        access_token: refreshed.access_token,
        // Preserve existing refresh token unless Google rotated/issued a new one
        refresh_token: refreshed.refresh_token ?? bundle.refresh_token,
        expires_at: refreshed.expires_at,
        scope: refreshed.scope ?? bundle.scope,
        calendar_id: bundle.calendar_id || "primary",
      };
      await supabase
        .from("calendar_connections")
        .update({
          token_reference: encryptSecret(JSON.stringify(bundle)),
          status: "connected",
        })
        .eq("id", conn.id)
        .eq("workspace_id", workspaceId);
    } catch (err) {
      logServerEvent("warn", "google_token_refresh_failed", {
        connection_id: conn.id,
        reason: err instanceof GoogleApiError ? err.reason ?? "unknown" : "unknown",
      });
      await supabase
        .from("calendar_connections")
        .update({ status: "error" })
        .eq("id", conn.id)
        .eq("workspace_id", workspaceId);
      throw new Error("Google Calendar access was revoked or expired. Please reconnect.");
    }
  }

  return { bundle, connectionId: conn.id };
}

/**
 * Executes a Google Calendar API call with a single automatic token refresh retry on 401.
 * Marks the connection `error` only if auth still fails (or on insufficientPermissions).
 */
export async function withGoogleCalendarAuth<T>(
  supabase: SupabaseClient,
  workspaceId: string,
  fn: (bundle: StoredGoogleTokenBundle, connectionId: string) => Promise<T>
): Promise<T> {
  const { bundle, connectionId } = await getActiveGoogleBundle(supabase, workspaceId);
  try {
    return await fn(bundle, connectionId);
  } catch (err) {
    if (err instanceof GoogleApiError && err.status === 401 && bundle.refresh_token) {
      // Retry once after force-refreshing the access token
      const refreshed = await getActiveGoogleBundle(supabase, workspaceId, {
        forceRefresh: true,
      });
      return await fn(refreshed.bundle, refreshed.connectionId);
    }

    if (
      err instanceof GoogleApiError &&
      (err.status === 401 ||
        (err.status === 403 && err.reason === "insufficientPermissions"))
    ) {
      await supabase
        .from("calendar_connections")
        .update({ status: "error" })
        .eq("id", connectionId)
        .eq("workspace_id", workspaceId);
    }
    throw err;
  }
}
