import { cn } from "@/lib/utils";

/**
 * A variant's colour. Decoration: the variant is named beside it. The thin
 * ink outline keeps white visible on a light card, and black on a dark one.
 */
export function Swatch({
  color,
  className,
}: {
  color: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      data-slot="swatch"
      className={cn(
        "block size-6 shrink-0 rounded-sm border border-ink/20",
        className,
      )}
      style={{ backgroundColor: color }}
    />
  );
}
