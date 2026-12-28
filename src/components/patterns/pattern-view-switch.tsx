import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { patternsHref, type PatternSearch } from "@/lib/pattern-search";
import { patternViews, type PatternView } from "@/lib/patterns";

/**
 * Switches the pattern list between Ready to make and In the making, each
 * with how many active patterns it has. The search and filters stay.
 */
export function PatternViewSwitch({
  current,
  counts,
}: {
  current: PatternSearch;
  counts: Record<PatternView, number>;
}) {
  const t = useTranslations("Patterns.views");
  const format = useFormatter();
  return (
    <nav
      aria-label={t("label")}
      className="flex flex-wrap gap-0.5 rounded-pill bg-surface-track p-space-1"
    >
      {patternViews.map((view) => (
        <Link
          key={view}
          href={patternsHref({ ...current, view })}
          aria-current={view === current.view ? "page" : undefined}
          className="flex min-h-control items-center gap-1.5 rounded-pill px-space-4 text-label text-ink-secondary transition-colors duration-motion-fast ease-settle hover:text-ink aria-[current=page]:bg-surface-card aria-[current=page]:text-ink"
        >
          {t(view)}{" "}
          <span className="font-medium text-ink-muted">
            {format.number(counts[view])}
          </span>
        </Link>
      ))}
    </nav>
  );
}
