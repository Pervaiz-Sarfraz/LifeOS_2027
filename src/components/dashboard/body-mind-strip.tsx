"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { SolarCard } from "@/components/ui/solar-card";
import { cn } from "@/lib/utils";

export interface BodyMindStripProps {
  /** Scoped key for persisting today's counters per workspace + date */
  storageKey?: string;
  /** Demo mode disables localStorage persistence (used on landing page) */
  demoMode?: boolean;
  className?: string;
}

interface BodyMindState {
  water: number; // glasses (goal 8)
  sleep: number; // hours (goal 8)
  training: number; // days this week (goal 5)
  reading: number; // pages today (goal 20)
}

const DEFAULT_STATE: BodyMindState = {
  water: 0,
  sleep: 0,
  training: 0,
  reading: 0,
};

const DEMO_STATE: BodyMindState = {
  water: 5,
  sleep: 7.5,
  training: 4,
  reading: 20,
};

export function BodyMindStrip({
  storageKey,
  demoMode = false,
  className,
}: BodyMindStripProps) {
  const uid = React.useId().replace(/:/g, "");
  const [state, setState] = React.useState<BodyMindState>(
    demoMode ? DEMO_STATE : DEFAULT_STATE
  );
  const [pouring, setPouring] = React.useState(false);
  const pourTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (demoMode || !storageKey) return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BodyMindState>;
        setState({
          water: typeof parsed.water === "number" ? parsed.water : 0,
          sleep: typeof parsed.sleep === "number" ? parsed.sleep : 0,
          training: typeof parsed.training === "number" ? parsed.training : 0,
          reading: typeof parsed.reading === "number" ? parsed.reading : 0,
        });
      }
    } catch {
      // Ignore storage access errors
    }
  }, [demoMode, storageKey]);

  React.useEffect(() => {
    if (demoMode || !storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [demoMode, storageKey, state]);

  React.useEffect(() => {
    return () => {
      if (pourTimer.current) clearTimeout(pourTimer.current);
    };
  }, []);

  function stepWater(delta: number) {
    setState((s) => ({ ...s, water: Math.max(0, Math.min(16, s.water + delta)) }));
    if (delta > 0) {
      setPouring(true);
      if (pourTimer.current) clearTimeout(pourTimer.current);
      pourTimer.current = setTimeout(() => setPouring(false), 620);
    }
  }

  function stepSleep(delta: number) {
    setState((s) => ({
      ...s,
      sleep: Math.max(0, Math.min(14, Math.round((s.sleep + delta) * 2) / 2)),
    }));
  }

  function stepTraining(delta: number) {
    setState((s) => ({
      ...s,
      training: Math.max(0, Math.min(7, s.training + delta)),
    }));
  }

  function stepReading(delta: number) {
    setState((s) => ({
      ...s,
      reading: Math.max(0, Math.min(200, s.reading + delta)),
    }));
  }

  const waterPct = Math.min(100, Math.round((state.water / 8) * 100));
  const waterTopY = 82 - (waterPct / 100) * 62;
  const readingDone = state.reading >= 20;

  return (
    <section aria-label="Body and mind" className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-medium text-[#f3f5f0]">Body and mind</h2>
        <span className="text-[11px] text-[#778073]">
          {demoMode ? "Interactive preview" : "Saved daily on this device"}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Water Glass */}
        <SolarCard variant="water" delayMs={30} className="flex flex-col justify-between p-4">
          <p className="text-xs font-medium text-[#c6cec2]">Water</p>
          <div className="my-2 flex justify-center">
            <svg viewBox="0 0 90 96" className="h-24 w-24 overflow-visible" aria-hidden="true">
              <defs>
                <clipPath id={`bm-glass-${uid}`}>
                  <path d="M18 14 L72 14 L64 84 Q63 88 59 88 L31 88 Q27 88 26 84 Z" />
                </clipPath>
                <linearGradient id={`bm-wgrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a7e1f2" />
                  <stop offset="100%" stopColor="#2f7f9e" />
                </linearGradient>
              </defs>
              {pouring ? (
                <rect
                  x="43"
                  y="-4"
                  width="4"
                  height={Math.max(12, waterTopY + 6)}
                  rx="2"
                  fill="#d8f2fa"
                  className="animate-pour-stream"
                />
              ) : null}
              <g clipPath={`url(#bm-glass-${uid})`}>
                <g
                  style={{
                    transform: `translateY(${waterTopY}px)`,
                    transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  <path
                    d="M0 3 Q22 -3 45 3 T90 3 T135 3 T180 3 V96 H0 Z"
                    fill={`url(#bm-wgrad-${uid})`}
                    className="animate-wave-slow"
                  />
                </g>
              </g>
              <path
                d="M18 14 L72 14 L64 84 Q63 88 59 88 L31 88 Q27 88 26 84 Z"
                fill="none"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="2.2"
              />
              <path
                d="M25 22 L30 78"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => stepWater(-1)}
              aria-label="Remove one glass of water"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#c6cec2] hover:border-[#6ec1dc]/50 cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="text-center">
              <p className="font-display text-xl font-semibold tabular-nums text-[#f8faf7]">
                {state.water}
              </p>
              <p className="text-[10px] text-[#778073]">of 8 glasses</p>
            </div>
            <button
              type="button"
              onClick={() => stepWater(1)}
              aria-label="Add one glass of water"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#f3f5f0] hover:border-[#6ec1dc]/60 hover:bg-[#6ec1dc]/18 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </SolarCard>

        {/* 2. Sleep Moon */}
        <SolarCard variant="lime" delayMs={70} className="flex flex-col justify-between p-4">
          <p className="text-xs font-medium text-[#c6cec2]">Sleep</p>
          <div className="my-2 flex justify-center">
            <svg viewBox="0 0 110 96" className="h-24 w-28" aria-hidden="true">
              <circle cx="55" cy="48" r="34" fill="#c7f042" opacity="0.14" className="animate-subtle-pulse" />
              <circle cx="55" cy="48" r="26" fill="#d8e8a8" opacity="0.92" />
              <circle cx="48" cy="42" r="4" fill="#9fb270" opacity="0.38" />
              <circle cx="62" cy="54" r="5" fill="#9fb270" opacity="0.3" />
              <path d="M22 72 Q55 62 88 72 V84 H22 Z" fill="#1e241b" />
              <circle cx="24" cy="28" r="2" fill="#e6ff96" className="animate-subtle-pulse" />
              <circle cx="88" cy="24" r="1.6" fill="#c7f042" />
              <text x="78" y="38" fontSize="11" fontWeight="600" fill="#c7f042">z</text>
              <text x="86" y="30" fontSize="8" fontWeight="600" fill="#9da698">z</text>
            </svg>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => stepSleep(-0.5)}
              aria-label="Decrease sleep hours"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#c6cec2] hover:border-[#c7f042]/50 cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="text-center">
              <p className="font-display text-xl font-semibold tabular-nums text-[#f8faf7]">
                {state.sleep}
              </p>
              <p className="text-[10px] text-[#778073]">of 8 hours</p>
            </div>
            <button
              type="button"
              onClick={() => stepSleep(0.5)}
              aria-label="Increase sleep hours"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#f3f5f0] hover:border-[#c7f042]/60 hover:bg-[#c7f042]/18 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </SolarCard>

        {/* 3. Training Barbell */}
        <SolarCard variant="lime" delayMs={110} className="flex flex-col justify-between p-4">
          <p className="text-xs font-medium text-[#c6cec2]">Training</p>
          <div className="my-2 flex justify-center">
            <svg viewBox="0 0 130 96" className="h-24 w-32" aria-hidden="true">
              <rect x="24" y="45" width="82" height="6" rx="3" fill="#c6cec2" />
              {/* Left plates */}
              <rect x="14" y="30" width="8" height="36" rx="3" fill="#778073" />
              <rect x="24" y="22" width="11" height="52" rx="4" fill="#c7f042" />
              {/* Right plates */}
              <rect x="95" y="22" width="11" height="52" rx="4" fill="#c7f042" />
              <rect x="108" y="30" width="8" height="36" rx="3" fill="#778073" />
              {/* Subtle ground shadow */}
              <ellipse cx="65" cy="82" rx="40" ry="4" fill="#000" opacity="0.35" />
            </svg>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-xl font-semibold tabular-nums text-[#f8faf7]">
                {state.training}
              </p>
              <p className="text-[10px] text-[#778073]">of 5 days</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepTraining(-1)}
                aria-label="Decrease training days"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#c6cec2] hover:border-[#c7f042]/50 cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => stepTraining(1)}
                className="rounded-full bg-[#c7f042] px-3 py-1.5 text-[11px] font-semibold text-[#0c0e09] hover:bg-[#d4f760] cursor-pointer"
              >
                Trained
              </button>
            </div>
          </div>
        </SolarCard>

        {/* 4. Reading Book */}
        <SolarCard variant="emerald" delayMs={150} className="flex flex-col justify-between p-4">
          <p className="text-xs font-medium text-[#c6cec2]">Reading</p>
          <div className="my-2 flex justify-center">
            <svg viewBox="0 0 120 96" className="h-24 w-28" aria-hidden="true">
              {/* Open book pages */}
              <path d="M16 32 Q38 24 60 36 L60 76 Q38 66 16 74 Z" fill="#f1f4ef" />
              <path d="M104 32 Q82 24 60 36 L60 76 Q82 66 104 74 Z" fill="#e2e7df" />
              {/* Spine */}
              <line x1="60" y1="36" x2="60" y2="76" stroke="#c7f042" strokeWidth="2.5" />
              {/* Bookmark ribbon */}
              <path d="M84 31 V52 L88 48 L92 52 V29 Z" fill="#c7f042" />
              {/* Sparkles */}
              <circle cx="34" cy="20" r="2.2" fill="#c7f042" className="animate-subtle-pulse" />
              <circle cx="60" cy="14" r="3" fill="#d4f760" className="animate-subtle-pulse" />
              <circle cx="88" cy="18" r="2" fill="#58b89a" className="animate-subtle-pulse" />
            </svg>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => stepReading(-5)}
              aria-label="Remove 5 pages read"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#c6cec2] hover:border-[#58b89a]/50 cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="text-center">
              <p className="font-display text-xl font-semibold tabular-nums text-[#f8faf7]">
                {state.reading}
              </p>
              <p
                className={cn(
                  "text-[10px]",
                  readingDone ? "text-[#c7f042] font-medium" : "text-[#778073]"
                )}
              >
                {readingDone ? "Goal reached" : "of 20 pages"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => stepReading(5)}
              aria-label="Add 5 pages read"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-[#1c201b] text-[#f3f5f0] hover:border-[#58b89a]/60 hover:bg-[#58b89a]/18 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </SolarCard>
      </div>
    </section>
  );
}
