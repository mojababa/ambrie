"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-small leading-none font-semibold text-ink select-none",
        className,
      )}
      {...props}
    />
  );
}

/** The label of a fieldset: a group of inputs. */
function Legend({ className, ...props }: React.ComponentProps<"legend">) {
  return (
    <legend
      data-slot="legend"
      className={cn("text-small font-semibold text-ink", className)}
      {...props}
    />
  );
}

export { Label, Legend };
