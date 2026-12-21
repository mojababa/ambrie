import { Settings } from "lucide-react";

import type { AppSection } from "@/lib/app-sections";
import { cn } from "@/lib/utils";

/**
 * The design system's duotone section icons (its Icons group): a line in
 * `currentColor` with a soft colour dot behind it. Home is the group's
 * overview niche; Offers (a tag) and Finances (a coin purse) are drawn here
 * to the same recipe: 24 × 24, 1.8 stroke, round caps and joins, the dot a
 * circle at 14.5, 10, r 7 with no stroke. The dot keeps its colour in dark.
 */
const duotone = {
  home: { dot: "fill-lemon", line: "M5 21V11a7 7 0 0 1 14 0v10zM12 17v.01" },
  inventory: {
    dot: "fill-rose",
    line: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
  },
  patterns: {
    dot: "fill-mint",
    line: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
  },
  projects: {
    dot: "fill-lavender",
    line: "M12 4a8 8 0 1 0 8 8M12 8a4 4 0 1 0 4 4M20 4l-8 8",
  },
  offers: {
    dot: "fill-periwinkle",
    line: "M3 4v7l10 10 8-8L11 3H4a1 1 0 0 0-1 1zM7.5 7.5v.01",
  },
  finances: {
    dot: "fill-lemon",
    line: "M5.5 9C3 12 4 20.5 12 20.5S21 12 18.5 9M5.5 9a6.5 2 0 0 1 13 0M10.7 7.1l-.5-1.7M13.3 7.1l.5-1.7M9.3 4.4a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0M12.9 4.4a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0",
  },
} satisfies Record<Exclude<AppSection["key"], "settings">, object>;

/**
 * A section's icon, at the nav's 18px unless `className` sizes it. Settings
 * is a utility, so it stays a single-colour line icon.
 */
export function SectionIcon({
  section,
  className,
}: {
  section: AppSection["key"];
  className?: string;
}) {
  if (section === "settings")
    return <Settings aria-hidden className={cn("size-4.5", className)} />;
  const { dot, line } = duotone[section];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("size-4.5 shrink-0", className)}
    >
      <circle cx="14.5" cy="10" r="7" stroke="none" className={dot} />
      <path d={line} />
    </svg>
  );
}
