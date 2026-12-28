import { cn } from "@/lib/utils";

/**
 * How many things a list's search and filters show, announced as it changes.
 * It's always on the page, so that it can be: with nothing to show, where
 * `ListFilters` says so, it's for assistive technology only.
 */
export function ResultCount({
  count,
  children,
}: {
  count: number;
  /** The count in words. */
  children: React.ReactNode;
}) {
  return (
    // `aria-live`, though the role implies it, keeps it announced behind the
    // filters' sheet on a phone.
    <p
      role="status"
      aria-live="polite"
      className={cn("text-small text-ink-muted", !count && "sr-only")}
    >
      {children}
    </p>
  );
}
