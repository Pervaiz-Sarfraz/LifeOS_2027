import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7f042]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0c0b] cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#c7f042] text-[#0c0e09] font-semibold hover:bg-[#d4f760] shadow-[0_6px_18px_-8px_rgba(199,240,66,0.55)]",
        secondary:
          "bg-[#1e221d] text-[#f3f5f0] border border-white/10 hover:bg-[#272c25]",
        outline:
          "border border-white/14 bg-transparent text-[#e2e7df] hover:bg-[#1e221d] hover:border-[#c7f042]/45 hover:text-[#f8faf7]",
        ghost: "text-[#b6bfb1] hover:bg-[#1c201b] hover:text-[#f3f5f0]",
        destructive:
          "bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
