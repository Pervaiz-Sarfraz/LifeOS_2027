import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-white/12 bg-[#101210] px-3 py-2 text-sm text-[#f3f5f0] placeholder:text-[#6b7367] transition-colors focus-visible:outline-none focus-visible:border-[#c7f042] focus-visible:ring-1 focus-visible:ring-[#c7f042]/50 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-lg border border-white/12 bg-[#101210] px-3 py-2 text-sm text-[#f3f5f0] placeholder:text-[#6b7367] transition-colors focus-visible:outline-none focus-visible:border-[#c7f042] focus-visible:ring-1 focus-visible:ring-[#c7f042]/50 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export const SelectField = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select
      className={cn(
        "flex h-10 w-full rounded-lg border border-white/12 bg-[#111311] px-3 py-2 text-sm text-[#f3f5f0] transition-colors focus-visible:outline-none focus-visible:border-[#c7f042] focus-visible:ring-1 focus-visible:ring-[#c7f042]/50 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    >
      {children}
    </select>
  );
});
SelectField.displayName = "SelectField";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn("text-xs font-medium text-[#c6cec2]", className)}
    {...props}
  />
));
Label.displayName = "Label";
