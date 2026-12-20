import * as React from "react";

import { cn } from "@/lib/utils";

import { fieldStyle } from "./input";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldStyle,
        "flex field-sizing-content min-h-20 py-2.5",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
