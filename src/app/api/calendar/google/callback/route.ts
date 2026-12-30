import { NextResponse, type NextRequest } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret, verifyOAuthState } from "@/lib/security/crypto";
import {
  exchangeCodeForTokens,
  fetchGoogleUserEmail,
  hasRequiredCalendarScopes,
  OAUTH_NONCE_COOKIE,
} from "@/lib/google/calendar";
import { logServerEvent } from "@/lib/security/logger";

function redirectWithCleanup(request: NextRequest, query: string) {
  const res = NextResponse.redirect(new URL(`/calendar?${query}`, request.url));
  res.cookies.set(OAUTH_NONCE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/calendar/google/callback",
    maxAge: 0,
  });
  return res;
}

export async function GET(request: NextRequest) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.redirect(new URL("/login?next=/calendar", request.url));
  }

  const { searchParams } = new URL(request.url);
  const errorParam = searchParams.get("error");
  if (errorParam) {
    return redirectWithCleanup(request, "google_error=access_denied");
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const nonceCookie = request.cookies.get(OAUTH_NONCE_COOKIE)?.value ?? "";

  if (!code || !state || !nonceCookie) {
    return redirectWithCleanup(request, "google_error=invalid_state");
  }

  try {
    verifyOAuthState(state, nonceCookie, ctx.userId, ctx.workspaceId);
  } catch (err) {
    logServerEvent("warn", "google_oauth_state_rejected", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return redirectWithCleanup(request, "google_error=state_verification_failed");
  }

  const supabase = await createClient();
  if (!supabase) {
    return redirectWithCleanup(request, "google_error=db_unavailable");
  }

  try {
    const tokens = await exchangeCodeForTokens(code);

    // Reject connections where the user or Google Cloud project omitted required Calendar scopes
    if (!hasRequiredCalendarScopes(tokens.scope)) {
      logServerEvent("warn", "google_oauth_missing_calendar_scopes", {
        granted_scopes: tokens.scope ?? "(none)",
      });
      return redirectWithCleanup(request, "google_error=missing_calendar_scope");
    }

    // Preserve previous refresh token / calendar_id if Google did not reissue refresh_token
    const { data: existingConn } = await supabase
      .from("calendar_connections")
      .select("token_reference")
      .eq("workspace_id", ctx.workspaceId)
      .eq("provider", "google")
      .maybeSingle();

    if (existingConn?.token_reference && !tokens.refresh_token) {
      try {
        const { decryptSecret } = await import("@/lib/security/crypto");
        const prev = JSON.parse(decryptSecret(existingConn.token_reference)) as {
          refresh_token?: string;
          calendar_id?: string;
        };
        if (prev.refresh_token) tokens.refresh_token = prev.refresh_token;
        if (prev.calendar_id) tokens.calendar_id = prev.calendar_id;
      } catch {
        // Ignore unreadable previous bundle
      }
    }

    const email = await fetchGoogleUserEmail(tokens.access_token);
    const encryptedBundle = encryptSecret(JSON.stringify(tokens));

    const { error: upsertError } = await supabase
      .from("calendar_connections")
      .upsert(
        {
          workspace_id: ctx.workspaceId,
          provider: "google",
          external_account_email: email,
          token_reference: encryptedBundle,
          status: "connected",
        },
        { onConflict: "workspace_id,provider" }
      );

    if (upsertError) {
      logServerEvent("error", "google_connection_upsert_failed", {
        code: upsertError.code,
      });
      return redirectWithCleanup(request, "google_error=save_failed");
    }

    return redirectWithCleanup(request, "google=connected");
  } catch (err) {
    logServerEvent("error", "google_oauth_callback_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return redirectWithCleanup(request, "google_error=token_exchange_failed");
  }
}
