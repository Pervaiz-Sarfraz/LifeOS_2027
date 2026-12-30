import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  checkDistributedRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";
import { logServerEvent } from "@/lib/security/logger";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB (Groq Whisper limit)
const ALLOWED_AUDIO_PREFIXES = [
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/x-m4a",
  "audio/flac",
];

export async function POST(request: Request) {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const rl = await checkDistributedRateLimit(supabase, "ai_extract");
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const apiKey = process.env.GROQ_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Speech-to-text requires GROQ_API_KEY configured on the server. You can type or paste your update directly below.",
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("audio");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No audio recording provided." }, { status: 400 });
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "Audio recording is empty." }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Audio recording exceeds the 25 MB limit. Please record a shorter update." },
      { status: 413 }
    );
  }

  const mime = (file.type || "audio/webm").toLowerCase();
  if (!ALLOWED_AUDIO_PREFIXES.some((prefix) => mime.startsWith(prefix))) {
    return NextResponse.json(
      { error: `Unsupported audio format (${mime}).` },
      { status: 400 }
    );
  }

  const model = process.env.GROQ_WHISPER_MODEL?.trim() || "whisper-large-v3-turbo";

  const upstreamForm = new FormData();
  upstreamForm.append("file", file, file.name || "recording.webm");
  upstreamForm.append("model", model);
  upstreamForm.append("response_format", "json");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstreamForm,
      signal: controller.signal,
    });

    if (res.status === 429) {
      return NextResponse.json(
        { error: "Groq transcription rate limit reached. Please try again shortly or type your update." },
        { status: 429 }
      );
    }
    if (!res.ok) {
      logServerEvent("warn", "groq_transcribe_failed", { status: res.status, model });
      return NextResponse.json(
        { error: `Transcription failed (status ${res.status}). You can type or paste your update instead.` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as { text?: string };
    const transcript = (data.text ?? "").trim();
    if (!transcript) {
      return NextResponse.json(
        { error: "No speech detected in the recording. Please try again or type your update." },
        { status: 422 }
      );
    }

    // Audio is never stored permanently — only the returned transcript is kept in memory.
    return NextResponse.json({
      transcript,
      model,
    });
  } catch (err) {
    logServerEvent("error", "groq_transcribe_error", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      { error: "Transcription request failed or timed out. Please type your update instead." },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
