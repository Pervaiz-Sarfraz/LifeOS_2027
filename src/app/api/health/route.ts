import { NextResponse } from "next/server";
import { getAIProviderConfig, isGoogleCalendarConfigured, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  const ai = getAIProviderConfig();
  return NextResponse.json({
    status: "ok",
    app: "LifeOS 2027",
    timestamp: new Date().toISOString(),
    integrations: {
      supabaseConfigured: isSupabaseConfigured(),
      aiProvider: ai.provider,
      groqConfigured: ai.groqConfigured,
      googleCalendarConfigured: isGoogleCalendarConfigured(),
    },
  });
}
