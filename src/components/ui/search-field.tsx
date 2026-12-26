import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

import { Input } from "./input";

/**
 * A list's search. Its label is for assistive technology only: the
 * magnifier says it to everyone else, and the placeholder what to look for.
 */
function SearchField({
  label,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type"> & {
  label: string;
  /** Of the box around the input, which fills it. */
  className?: string;
}) {
  return (
    <label className={cn("relative block", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted"
      />
      <span className="sr-only">{label}</span>
      <Input
        type="search"
        // A phone may have no room for the whole placeholder.
        className="rounded-pill pr-4 pl-10.5 text-ellipsis"
        {...props}
      />
    </label>
  );
}

export { SearchField };
