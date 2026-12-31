"use client";

import * as React from "react";

export type MoodSky = "low" | "flat" | "steady" | "good" | "great";

const MOOD_SUN_CONFIG: Record<
  MoodSky,
  { skyTop: string; skyBot: string; sunY: number; sunR: number; opacity: number }
> = {
  low: { skyTop: "#151914", skyBot: "#2a3320", sunY: 118, sunR: 28, opacity: 0.48 },
  flat: { skyTop: "#191e16", skyBot: "#374425", sunY: 102, sunR: 32, opacity: 0.62 },
  steady: { skyTop: "#1d2418", skyBot: "#4b5e2a", sunY: 84, sunR: 36, opacity: 0.78 },
  good: { skyTop: "#242e1b", skyBot: "#6a8730", sunY: 66, sunR: 40, opacity: 0.92 },
  great: { skyTop: "#2c3a1d", skyBot: "#8ab038", sunY: 50, sunR: 44, opacity: 1 },
};

/**
 * Pure SVG atmospheric lime-sun horizon landscape.
 * Dynamically adjusts sun elevation & glow intensity based on mood.
 */
export function HorizonBannerArt({
  mood = "good",
  showBirds = true,
  className = "",
}: {
  mood?: MoodSky;
  showBirds?: boolean;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, "");
  const skyId = `sky-${uid}`;
  const glowId = `glow-${uid}`;
  const waterId = `water-${uid}`;
  const cfg = MOOD_SUN_CONFIG[mood];

  return (
    <svg
      viewBox="0 0 600 180"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={cfg.skyTop} />
          <stop offset="68%" stopColor={cfg.skyBot} />
          <stop offset="100%" stopColor="#1b2117" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ecffb0" stopOpacity={cfg.opacity} />
          <stop offset="35%" stopColor="#c7f042" stopOpacity={cfg.opacity * 0.55} />
          <stop offset="100%" stopColor="#c7f042" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={waterId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fa335" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#141812" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Sky */}
      <rect width="600" height="180" fill={`url(#${skyId})`} />

      {/* Atmospheric glow halo */}
      <circle cx="430" cy={cfg.sunY} r={cfg.sunR * 3.1} fill={`url(#${glowId})`} />

      {/* Glowing lime sun disc */}
      <circle
        cx="430"
        cy={cfg.sunY}
        r={cfg.sunR}
        fill="#e6ff96"
        opacity={0.9 * cfg.opacity + 0.1}
        style={{ transition: "all 600ms cubic-bezier(0.22, 1, 0.36, 1)" }}
      />

      {/* Subtle flying birds */}
      {showBirds ? (
        <g
          fill="none"
          stroke="#0f130d"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.55"
          className="animate-bird-drift"
        >
          <path d="M280 50 Q285 45 290 50 Q295 45 300 50" />
          <path d="M312 40 Q316 36 320 40 Q324 36 328 40" />
          <path d="M258 64 Q261 60 264 64 Q267 60 270 64" />
        </g>
      ) : null}

      {/* Distant hills */}
      <path
        d="M0 132 Q95 92 210 120 T420 110 T600 124 V180 H0 Z"
        fill="#28311f"
        opacity="0.88"
      />
      {/* Mid hills */}
      <path
        d="M0 144 Q140 108 270 134 T510 122 T600 136 V180 H0 Z"
        fill="#1e2517"
      />
      {/* Foreground water reflection */}
      <rect x="0" y="148" width="600" height="32" fill={`url(#${waterId})`} />
      {/* Sun shimmer lines on water */}
      <g opacity={0.45 * cfg.opacity}>
        <rect x="398" y="153" width="64" height="2" rx="1" fill="#e6ff96" />
        <rect x="410" y="159" width="40" height="1.8" rx="1" fill="#c7f042" />
        <rect x="418" y="165" width="24" height="1.5" rx="1" fill="#c7f042" />
      </g>
    </svg>
  );
}

/**
 * Vector mountain climb with lime achievement flags.
 */
export function GoalMountainArt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 150"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <rect width="360" height="150" fill="#232b1c" />
      <circle cx="115" cy="54" r="24" fill="#d9f77e" opacity="0.82" />
      <path d="M0 112 Q90 88 180 104 T360 92 V150 H0 Z" fill="#3a4726" opacity="0.7" />
      {/* Main peak */}
      <path d="M40 150 L270 28 L360 78 V150 Z" fill="#171b14" />
      {/* Dotted trail */}
      <path
        d="M52 146 Q165 92 268 34"
        fill="none"
        stroke="#c7f042"
        strokeWidth="2"
        strokeDasharray="3 5"
        opacity="0.8"
      />
      {/* Flag 1 */}
      <g transform="translate(154 78)">
        <line x1="0" y1="0" x2="0" y2="20" stroke="#c7f042" strokeWidth="1.8" />
        <path d="M0 0 L14 5 L0 10 Z" fill="#c7f042" />
      </g>
      {/* Flag 2 */}
      <g transform="translate(212 46)">
        <line x1="0" y1="0" x2="0" y2="20" stroke="#c7f042" strokeWidth="1.8" />
        <path d="M0 0 L14 5 L0 10 Z" fill="#c7f042" />
      </g>
      {/* Summit flag */}
      <g transform="translate(268 12)">
        <line x1="0" y1="0" x2="0" y2="20" stroke="#f3f5f0" strokeWidth="2" />
        <path d="M0 0 L16 6 L0 12 Z" fill="#c7f042" />
      </g>
    </svg>
  );
}
