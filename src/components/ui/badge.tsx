import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#c7f042]/35 bg-[#c7f042]/12 text-[#d8f778]",
        secondary: "border-white/10 bg-[#1e221d] text-[#c6cec2]",
        teal: "border-[#58b89a]/35 bg-[#58b89a]/12 text-[#8fd9c1]",
        amber: "border-[#e8b84a]/35 bg-[#e8b84a]/12 text-[#f3d485]",
        rose: "border-rose-400/35 bg-rose-500/12 text-rose-200",
        sky: "border-[#6ec1dc]/35 bg-[#6ec1dc]/12 text-[#a7dce9]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export function ProgressBar({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[#242922]", className)}
    >
      <div
        className="h-full rounded-full bg-[#c7f042] transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
