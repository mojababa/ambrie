import { cn } from "@/lib/utils";

/**
 * How much of something is done. Hidden from assistive technology: the words
 * beside it ("12 of 58 rows done") must say the same.
 */
function ProgressBar({
  done,
  total,
  size = "default",
  className,
}: {
  done: number;
  total: number;
  /** "lg" on the page of what it measures. */
  size?: "default" | "lg";
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-slot="progress-bar"
      className={cn(
        "overflow-hidden rounded-pill bg-surface-track",
        size === "lg" ? "h-2.5" : "h-1.5",
        className,
      )}
    >
      <div
        className="h-full bg-pink transition-[width] duration-motion-slow ease-settle"
        style={{ width: `${total ? (done / total) * 100 : 0}%` }}
      />
    </div>
  );
}

export { ProgressBar };
