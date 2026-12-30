"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Pause, Play, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function VoiceRecorder({
  onTranscript,
  disabled,
}: {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}) {
  const [supported, setSupported] = useState(true);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setSupported(
      typeof window !== "undefined" &&
        typeof navigator !== "undefined" &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeof MediaRecorder !== "undefined"
    );
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function startTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  }

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  async function uploadForTranscription(blob: Blob) {
    setTranscribing(true);
    setError(null);
    try {
      const formData = new FormData();
      const ext = blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
      formData.append("audio", blob, `daily-update.${ext}`);

      const res = await fetch("/api/ai/transcribe", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { transcript?: string; error?: string };
      if (!res.ok || !json.transcript) {
        setError(json.error ?? "Transcription failed. You can type or paste your update below.");
        return;
      }
      onTranscript(json.transcript);
    } catch {
      setError("Network error during transcription. Please type or paste your update below.");
    } finally {
      setTranscribing(false);
    }
  }

  async function handleStart() {
    setError(null);
    chunksRef.current = [];
    setSeconds(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stopTimer();
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        setRecording(false);
        setPaused(false);
        if (blob.size > 0) {
          void uploadForTranscription(blob);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setRecording(true);
      setPaused(false);
      startTimer();
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission denied. Allow microphone access or type your update below."
          : "Could not access microphone. You can type or paste your update below.";
      setError(msg);
    }
  }

  function handlePauseToggle() {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      stopTimer();
      setPaused(true);
    } else if (rec.state === "paused") {
      rec.resume();
      startTimer();
      setPaused(false);
    }
  }

  function handleStop() {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-full border ${
              recording
                ? paused
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border-rose-500/50 bg-rose-500/15 text-rose-300 animate-pulse"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
            }`}
          >
            <Mic className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-100">
              Voice Recording
            </p>
            <p className="text-[11px] text-slate-400">
              Audio is transcribed in memory and never stored permanently.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={recording ? (paused ? "amber" : "rose") : "secondary"}>
            {transcribing
              ? "Transcribing..."
              : recording
              ? `${paused ? "Paused" : "Recording"} · ${formatTimer(seconds)}`
              : "Ready"}
          </Badge>
        </div>
      </div>

      {!supported ? (
        <p className="text-xs text-amber-300">
          Your browser does not support audio recording. Please type or paste your daily update below.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled || transcribing}
              onClick={handleStart}
            >
              {transcribing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Transcribing
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-emerald-400" /> Start Recording
                </>
              )}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handlePauseToggle}
              >
                {paused ? (
                  <>
                    <Play className="h-3.5 w-3.5" /> Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </>
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={handleStop}
              >
                <Square className="h-3.5 w-3.5" /> Stop & Transcribe
              </Button>
            </>
          )}

          {!recording && !transcribing ? (
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-slate-800 px-3 text-xs text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800/60">
              <Upload className="h-3.5 w-3.5" />
              <span>Upload audio</span>
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadForTranscription(f);
                  e.target.value = "";
                }}
              />
            </label>
          ) : null}
        </div>
      )}

      {error ? (
        <div role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
          {error}
        </div>
      ) : null}
    </div>
  );
}
