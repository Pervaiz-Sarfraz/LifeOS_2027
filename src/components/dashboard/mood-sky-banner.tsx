"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { HorizonBannerArt, type MoodSky } from "@/components/ui/horizon-banner";
import { cn } from "@/lib/utils";

const MOODS: Array<{ id: MoodSky; label: string }> = [
  { id: "low", label: "Low" },
  { id: "flat", label: "Flat" },
  { id: "steady", label: "Steady" },
  { id: "good", label: "Good" },
  { id: "great", label: "Great" },
];

export interface MoodSkyBannerProps {
  greetingName: string;
  dateLabel: string;
  timezone: string;
  /** Optional key to persist mood sky selection on this browser */
  storageKey?: string;
}

export function MoodSkyBanner({
  greetingName,
  dateLabel,
  timezone,
  storageKey,
}: MoodSkyBannerProps) {
  const [mood, setMood] = React.useState<MoodSky>("good");
  const [clock, setClock] = React.useState<string>("");

  React.useEffect(() => {
    if (storageKey) {
      try {
        const saved = window.localStorage.getItem(storageKey) as MoodSky | null;
        if (saved && MOODS.some((m) => m.id === saved)) setMood(saved);
      } catch {
        // Ignore storage errors
      }
    }
  }, [storageKey]);

  React.useEffect(() => {
    function tick() {
      try {
        setClock(
          new Intl.DateTimeFormat("en-US", {
            timeZone: timezone,
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date())
        );
      } catch {
        setClock("");
      }
    }
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [timezone]);

  function selectMood(next: MoodSky) {
    setMood(next);
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Ignore quota errors
      }
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#c7f042]/18 bg-[#141614] shadow-[0_20px_50px_-28px_rgba(199,240,66,0.22)]">
      {/* Dynamic SVG atmospheric sky */}
      <div className="absolute inset-0">
        <HorizonBannerArt mood={mood} className="h-full w-full" />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0d0f0c]/88 via-[#0d0f0c]/28 to-[#0d0f0c]/30"
        />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col justify-between gap-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#e2e7df]/90">
          <span className="rounded-full bg-black/35 px-3 py-1 backdrop-blur-xs border border-white/10">
            {dateLabel}
          </span>
          <div className="flex items-center gap-2">
            {clock ? (
              <span className="font-display text-sm font-medium tabular-nums text-[#f8faf7]">
                {clock}
              </span>
            ) : null}
            <Link
              href="/ai-tracker"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#c7f042] px-3 py-1 text-xs font-semibold text-[#0c0e09] shadow-sm transition-all hover:bg-[#d4f760]"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Voice Capture
            </Link>
          </div>
        </div>

        <div className="max-w-xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#f8faf7] sm:text-4xl">
            Good day, {greetingName}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#d8f778]/90">2027 is my year</p>
          <p className="mt-1.5 text-xs text-[#cfd8c9]">
            How does today feel? Your choice colors the horizon sky above.
          </p>
        </div>

        {/* Interactive mood sky selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMood(m.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-medium transition-all cursor-pointer",
                  mood === m.id
                    ? "border-[#c7f042] bg-[#c7f042]/20 text-[#f3f5f0] shadow-[0_0_16px_-4px_rgba(199,240,66,0.5)]"
                    : "border-white/12 bg-black/30 text-[#c6cec2] hover:border-white/30 hover:text-white"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          <Link
            href="/journal"
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[11px] font-medium text-[#f3f5f0] backdrop-blur-xs hover:border-[#c7f042]/50"
          >
            Close the day <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
