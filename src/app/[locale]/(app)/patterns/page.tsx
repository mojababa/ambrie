import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";

import { PatternFilters } from "@/components/patterns/pattern-filters";
import { PatternListRow } from "@/components/patterns/pattern-list-row";
import { PatternViewSwitch } from "@/components/patterns/pattern-view-switch";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import {
  parsePatternSearch,
  patternsHref,
  type PatternSearch,
} from "@/lib/pattern-search";
import type { PatternView } from "@/lib/patterns";
import { browsePatterns, countPatternViews } from "@/server/patterns/browse";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.patterns");
  return { title: t("title") };
}

type SearchParams = Record<string, string | string[] | undefined>;

export default function PatternsPage({
  searchParams,
}: PageProps<"/[locale]/patterns">) {
  return (
    <main className="flex flex-col gap-space-6">
      <Suspense
        fallback={
          <>
            <PatternsHeader />
            <Loader />
          </>
        }
      >
        <Patterns searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** The page's title and actions, with the switch between its views, if any. */
function PatternsHeader({ children }: { children?: ReactNode }) {
  const t = useTranslations();
  return (
    <header className="flex flex-wrap items-center justify-between gap-space-3">
      <h1 className="text-title-lg">{t("AppPages.patterns.title")}</h1>
      <div className="flex flex-wrap items-center gap-space-3">
        {children}
        <Link href="/patterns/new" className={buttonVariants()}>
          {t("Patterns.newPattern")}
        </Link>
      </div>
    </header>
  );
}

async function Patterns({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [ctx, params] = await Promise.all([
    requireWorkspaceContext(),
    searchParams,
  ]);
  const current = parsePatternSearch(params);
  const [patterns, counts] = await Promise.all([
    browsePatterns(ctx, {
      view: current.view,
      search: current.q,
      contentType: current.content,
      archived: current.archived,
    }),
    countPatternViews(ctx),
  ]);

  return (
    <>
      <PatternsHeader>
        <PatternViewSwitch current={current} counts={counts} />
      </PatternsHeader>
      <PatternFilters current={current} />
      {patterns.length ? (
        // 10px is the design system's own gap between rows.
        <ul className="flex flex-col gap-2.5">
          {patterns.map((pattern) => (
            <PatternListRow key={pattern.id} pattern={pattern} />
          ))}
        </ul>
      ) : (
        <NoPatterns current={current} counts={counts} />
      )}
    </>
  );
}

/** Why the list is empty, and where the patterns are, if there are any. */
function NoPatterns({
  current,
  counts,
}: {
  current: PatternSearch;
  counts: Record<PatternView, number>;
}) {
  const t = useTranslations("Patterns");
  if (current.q || current.content) return <EmptyState kind="search" />;
  if (current.archived) {
    return (
      <EmptyStateInline>{t(`noArchived.${current.view}`)}</EmptyStateInline>
    );
  }
  if (current.view === "ready" && counts.making) {
    return (
      <EmptyState
        kind="patterns"
        title={t("noReady.title")}
        hint={t("noReady.hint", { count: counts.making })}
      >
        <Link
          href={patternsHref({ ...current, view: "making" })}
          className={buttonVariants({ variant: "text" })}
        >
          {t("noReady.seeMaking")}
        </Link>
      </EmptyState>
    );
  }
  if (current.view === "making" && counts.ready) {
    return (
      <EmptyState
        kind="patterns"
        title={t("noMaking.title")}
        hint={t("noMaking.hint")}
      />
    );
  }
  return <EmptyState kind="patterns" />;
}
