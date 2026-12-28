"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import type { ListSearch } from "@/components/filters/use-list-search";
import { patternsHref, type PatternSearch } from "@/lib/pattern-search";
import { patternViews, type PatternView } from "@/lib/patterns";

/**
 * Switches the pattern list between Ready to make and In the making, each
 * with how many active patterns it has. The search and filters stay, also
 * those the page hasn't followed yet.
 */
export function PatternViewSwitch({
  search: { asked, text, change },
  counts,
}: {
  search: ListSearch<PatternSearch>;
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
          href={patternsHref({ ...asked, q: text, view })}
          onNavigate={(event) => {
            event.preventDefault();
            change({ view });
          }}
          aria-current={view === asked.view ? "page" : undefined}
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
