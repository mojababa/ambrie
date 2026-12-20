import { cn } from "@/lib/utils";

import { buttonVariants } from "./button";

/**
 * A button that picks files. The input itself is hidden inside its label,
 * which shows the input's focus and whether it is disabled.
 */
export function FileButton({
  variant,
  className,
  children,
  onPick,
  ...input
}: Omit<React.ComponentProps<"input">, "type" | "onChange"> & {
  variant?: "default" | "outline";
  /** Called with what was picked; picking the same file again calls it too. */
  onPick: (files: File[]) => void;
}) {
  return (
    <label
      data-slot="file-button"
      className={cn(
        buttonVariants({ variant }),
        "relative has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:pointer-events-none has-disabled:opacity-50",
        className,
      )}
    >
      {children}
      <input
        type="file"
        className="sr-only"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) onPick(files);
        }}
        {...input}
      />
    </label>
  );
}
