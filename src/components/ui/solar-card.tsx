"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type SolarVariant = "lime" | "coral" | "solar" | "emerald" | "water" | "neutral";

export interface SolarCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SolarVariant;
  tilt?: boolean;
  delayMs?: number;
}

/**
 * Compact Dark Sun spotlight card.
 * Tracks pointer position for a subtle sunset glow and gentle 3D tilt.
 * Falls back cleanly with zero transform when prefers-reduced-motion is enabled.
 */
export function SolarCard({
  variant = "lime",
  tilt = true,
  delayMs = 0,
  className,
  style,
  onPointerMove,
  onPointerLeave,
  children,
  ...props
}: SolarCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
      if (tilt && rect.width > 0 && rect.height > 0) {
        const px = x / rect.width - 0.5;
        const py = y / rect.height - 0.5;
        el.style.setProperty("--rx", `${(-py * 4).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${(px * 4).toFixed(2)}deg`);
      }
    }
    onPointerMove?.(e);
  }

  function handleLeave(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (el) {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    }
    onPointerLeave?.(e);
  }

  const variantClass =
    variant === "emerald"
      ? "solar-variant-emerald"
      : variant === "water"
      ? "solar-variant-water"
      : variant === "solar"
      ? "solar-variant-solar"
      : variant === "coral"
      ? "solar-variant-coral"
      : variant === "neutral"
      ? "solar-variant-neutral"
      : "solar-variant-lime";

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        animationDelay: delayMs ? `${delayMs}ms` : undefined,
        ...style,
      }}
      className={cn("solar-card animate-solar-rise", variantClass, className)}
      {...props}
    >
      <div className="solar-card-inner h-full">{children}</div>
    </div>
  );
}
