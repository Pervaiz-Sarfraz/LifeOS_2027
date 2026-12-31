"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DetailDialogProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function DetailDialog({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  className,
}: DetailDialogProps) {
  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close detail dialog"
        onClick={onClose}
        className="fixed inset-0 bg-black/78 backdrop-blur-xs cursor-default"
      />

      <div
        className={cn(
          "relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[#c7f042]/22 bg-[#141714] text-[#f3f5f0] shadow-[0_28px_60px_-20px_rgba(0,0,0,0.9)] animate-dialog-in",
          className
        )}
      >
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#c7f042]/70 to-transparent"
        />

        <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c7f042]">
                {eyebrow}
              </p>
            ) : null}
            <h3 className="mt-1 font-display text-lg font-medium tracking-tight text-[#f8faf7]">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-1 text-xs leading-relaxed text-[#9da698]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-[#1e221d] text-[#c6cec2] transition-colors hover:border-[#c7f042]/50 hover:text-[#f8faf7] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto px-5 pb-5 pt-1">{children}</div>

        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-white/8 bg-[#101210] px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
