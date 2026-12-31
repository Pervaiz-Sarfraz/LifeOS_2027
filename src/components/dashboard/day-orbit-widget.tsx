"use client";

import * as React from "react";
import { Sun, Moon } from "lucide-react";
import { SolarCard } from "@/components/ui/solar-card";
import { cn } from "@/lib/utils";

export interface DayOrbitWidgetProps {
  taskCompletionRatio: number;
  habitCompletionRatio: number;
  focusMinutesToday: number;
  timezone: string;
  demoHour?: number;
  className?: string;
  delayMs?: number;
}

/**
 * Compact 24-hour Lime Horizon orbital dial.
 * Shows live sun/moon position and real task/habit/focus rings.
 */
export function DayOrbitWidget({
  taskCompletionRatio,
  habitCompletionRatio,
  focusMinutesToday,
  timezone,
  demoHour,
  className,
  delayMs = 0,
}: DayOrbitWidgetProps) {
  const reactId = React.useId().replace(/:/g, "");
  const taskGradId = `orbitTask-${reactId}`;
  const habitGradId = `orbitHabit-${reactId}`;
  const sunOrbId = `sunOrb-${reactId}`;

  const [hour, setHour] = React.useState<number>(demoHour ?? 12);
  const [activeLayer, setActiveLayer] = React.useState<"tasks" | "habits" | "focus">("tasks");

  React.useEffect(() => {
    if (demoHour !== undefined) {
      setHour(demoHour);
      return;
    }
    function computeHour() {
      try {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone: timezone,
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(new Date());
        const h = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
        const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
        setHour((h % 24) + m / 60);
      } catch {
        const now = new Date();
        setHour(now.getHours() + now.getMinutes() / 60);
      }
    }
    computeHour();
    const id = setInterval(computeHour, 60_000);
    return () => clearInterval(id);
  }, [timezone, demoHour]);

  const isDaytime = hour >= 6 && hour < 19;
  const angleDeg = (hour / 24) * 360 - 90;
  const angleRad = (angleDeg * Math.PI) / 180;
  const sunX = 110 + Math.cos(angleRad) * 86;
  const sunY = 110 + Math.sin(angleRad) * 86;

  const taskCirc = 2 * Math.PI * 66;
  const habitCirc = 2 * Math.PI * 50;
  const taskOffset = taskCirc * (1 - Math.min(1, Math.max(0, taskCompletionRatio)));
  const habitOffset = habitCirc * (1 - Math.min(1, Math.max(0, habitCompletionRatio)));

  const displayHour = `${String(Math.floor(hour)).padStart(2, "0")}:${String(
    Math.round((hour % 1) * 60) % 60
  ).padStart(2, "0")}`;

  const centerReadout =
    activeLayer === "tasks"
      ? `${Math.round(taskCompletionRatio * 100)}%`
      : activeLayer === "habits"
      ? `${Math.round(habitCompletionRatio * 100)}%`
      : `${focusMinutesToday}m`;

  const centerLabel =
    activeLayer === "tasks"
      ? "Tasks done"
      : activeLayer === "habits"
      ? "Habits today"
      : "Focus time";

  return (
    <SolarCard variant="solar" delayMs={delayMs} className={cn("p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#d8f778]">
            {isDaytime ? (
              <Sun className="h-3.5 w-3.5 text-[#c7f042]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#6ec1dc]" />
            )}
            Day Orbit
          </p>
          <p className="mt-0.5 text-[11px] text-[#778073]">
            {timezone} · <span className="tabular-nums text-[#e2e7df]">{displayHour}</span>
          </p>
        </div>
        <div className="flex gap-1">
          {(["tasks", "habits", "focus"] as const).map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={() => setActiveLayer(layer)}
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[10px] font-medium capitalize transition-colors cursor-pointer",
                activeLayer === layer
                  ? "bg-[#c7f042] text-[#0c0e09] font-semibold"
                  : "text-[#9da698] hover:text-[#f3f5f0] border border-transparent"
              )}
            >
              {layer}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-col items-center">
        <div className="relative h-44 w-44">
          <div
            className="pointer-events-none absolute inset-4 rounded-full opacity-40 animate-sun-spin"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg, rgba(199,240,66,0.22) 28deg, transparent 66deg, rgba(88,184,154,0.16) 160deg, transparent 220deg, rgba(110,193,220,0.14) 295deg, transparent 360deg)",
              filter: "blur(12px)",
            }}
          />

          <svg viewBox="0 0 220 220" className="relative z-10 h-full w-full" aria-hidden="true">
            <defs>
              <linearGradient id={taskGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#d4f760" />
                <stop offset="100%" stopColor="#96be25" />
              </linearGradient>
              <linearGradient id={habitGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8fd9c1" />
                <stop offset="100%" stopColor="#58b89a" />
              </linearGradient>
              <radialGradient id={sunOrbId}>
                <stop offset="0%" stopColor="#f2ffba" />
                <stop offset="45%" stopColor="#c7f042" />
                <stop offset="100%" stopColor="#c7f042" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle
              cx="110"
              cy="110"
              r="86"
              fill="none"
              stroke="rgba(199,240,66,0.14)"
              strokeWidth="1.3"
              strokeDasharray="3 6"
            />

            <text x="110" y="13" textAnchor="middle" fontSize="9" fill="#778073">00</text>
            <text x="210" y="113" textAnchor="middle" fontSize="9" fill="#778073">06</text>
            <text x="110" y="214" textAnchor="middle" fontSize="9" fill="#778073">12</text>
            <text x="11" y="113" textAnchor="middle" fontSize="9" fill="#778073">18</text>

            <circle cx="110" cy="110" r="66" fill="none" stroke="rgba(199,240,66,0.12)" strokeWidth="7.5" />
            <circle
              cx="110"
              cy="110"
              r="66"
              fill="none"
              stroke={`url(#${taskGradId})`}
              strokeWidth={activeLayer === "tasks" ? 8.5 : 6.5}
              strokeLinecap="round"
              strokeDasharray={taskCirc}
              strokeDashoffset={taskOffset}
              transform="rotate(-90 110 110)"
              style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
            />

            <circle cx="110" cy="110" r="50" fill="none" stroke="rgba(88,184,154,0.14)" strokeWidth="6.5" />
            <circle
              cx="110"
              cy="110"
              r="50"
              fill="none"
              stroke={`url(#${habitGradId})`}
              strokeWidth={activeLayer === "habits" ? 7.5 : 5.5}
              strokeLinecap="round"
              strokeDasharray={habitCirc}
              strokeDashoffset={habitOffset}
              transform="rotate(-90 110 110)"
              style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
            />

            <circle cx={sunX} cy={sunY} r="14" fill={`url(#${sunOrbId})`} className="animate-subtle-pulse" />
            <circle
              cx={sunX}
              cy={sunY}
              r="5.5"
              fill={isDaytime ? "#ecffb0" : "#d7ecf5"}
              stroke={isDaytime ? "#c7f042" : "#6ec1dc"}
              strokeWidth="1.5"
            />
          </svg>

          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center text-center">
            <span className="font-display text-xl font-medium tabular-nums text-[#f8faf7]">
              {centerReadout}
            </span>
            <span className="text-[10px] text-[#9da698]">{centerLabel}</span>
          </div>
        </div>

        <div className="mt-1 flex items-center gap-3.5 text-[10px] text-[#9da698]">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c7f042]" /> Tasks
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#58b89a]" /> Habits
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6ec1dc]" /> Sun
          </span>
        </div>
      </div>
    </SolarCard>
  );
}
