import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

/**
 * The box shared by inputs, text areas and selects. Refused, its outline is
 * 2px: the border and a ring inside it, so nothing moves. Text is 16px on
 * phones, or iOS zooms in on it.
 */
const fieldStyle =
  "min-h-control w-full min-w-0 rounded-lg border border-border-strong bg-surface-card px-3.5 text-base text-ink transition-colors duration-motion-fast ease-settle placeholder:text-ink-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-error aria-invalid:ring-1 aria-invalid:ring-error aria-invalid:ring-inset md:text-body";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(fieldStyle, className)}
      {...props}
    />
  );
}

export { fieldStyle, Input };
