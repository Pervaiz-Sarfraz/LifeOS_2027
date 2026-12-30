import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/security/crypto";
import { revokeGoogleToken, type StoredGoogleTokenBundle } from "@/lib/google/calendar";

export async function POST() {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const { data: conn } = await supabase
    .from("calendar_connections")
    .select("id, token_reference")
    .eq("workspace_id", ctx.workspaceId)
    .eq("provider", "google")
    .maybeSingle();

  if (conn?.token_reference) {
    try {
      const bundle = JSON.parse(decryptSecret(conn.token_reference)) as StoredGoogleTokenBundle;
      await revokeGoogleToken(bundle.refresh_token || bundle.access_token);
    } catch {
      // Ignore decrypt/revoke errors during disconnect so user can always disconnect cleanly
    }
  }

  if (conn?.id) {
    await supabase
      .from("calendar_connections")
      .update({
        token_reference: null,
        external_account_email: null,
        status: "disconnected",
      })
      .eq("id", conn.id)
      .eq("workspace_id", ctx.workspaceId);
  }

  return NextResponse.json({ success: true });
}
