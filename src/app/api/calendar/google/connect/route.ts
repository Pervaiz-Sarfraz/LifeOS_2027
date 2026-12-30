import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { isGoogleCalendarConfigured } from "@/lib/env";
import { createOAuthState } from "@/lib/security/crypto";
import {
  buildGoogleAuthUrl,
  OAUTH_NONCE_COOKIE,
} from "@/lib/google/calendar";

export async function GET(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isGoogleCalendarConfigured()) {
    const url = new URL("/calendar?google_error=not_configured", request.url);
    return NextResponse.redirect(url);
  }

  const { state, nonce } = createOAuthState(ctx.userId, ctx.workspaceId);
  const authUrl = buildGoogleAuthUrl(state);

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/calendar/google/callback",
    maxAge: 600, // 10 minutes
  });
  return response;
}
