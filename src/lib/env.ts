export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && url.startsWith("http") && anonKey && anonKey.length > 10);
}

export function getSupabasePublicConfig(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return { url, anonKey };
}

export function getAIProviderConfig(): {
  provider: "manual" | "groq" | "ollama";
  groqConfigured: boolean;
  groqModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
} {
  const raw = (process.env.AI_PROVIDER ?? "manual").toLowerCase().trim();
  const provider = raw === "groq" || raw === "ollama" ? raw : "manual";
  const groqKey = process.env.GROQ_API_KEY ?? "";
  return {
    provider,
    groqConfigured: Boolean(groqKey.trim().length > 0),
    groqModel: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b",
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL?.trim() || "http://localhost:11434",
    ollamaModel: process.env.OLLAMA_MODEL?.trim() || "",
  };
}

export function isGoogleCalendarConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      (process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "").length >= 16
  );
}
