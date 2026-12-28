import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ResultCount } from "@/components/filters/result-count";
import {
  MakingPatternCard,
  ReadyPatternCard,
} from "@/components/patterns/pattern-card";
import { PatternFilters } from "@/components/patterns/pattern-filters";
import { PatternsHeader } from "@/components/patterns/patterns-header";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { isNarrowed } from "@/lib/list-address";
import {
  noFilters,
  parsePatternSearch,
  patternsHref,
  type PatternSearch,
} from "@/lib/pattern-search";
import type { PatternView } from "@/lib/patterns";
import { cn } from "@/lib/utils";
import { getStitchTerminology } from "@/server/accounts/preferences";
import type { MemberContext } from "@/server/accounts/workspace-context";
import {
  browseMakingPatterns,
  browseReadyPatterns,
  countPatternChoices,
  countPatternViews,
} from "@/server/patterns/browse";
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

async function Patterns({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [t, ctx, params] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    searchParams,
  ]);
  const current = parsePatternSearch(params);
  const [cards, viewCounts, choiceCounts] = await Promise.all([
    patternCards(ctx, current),
    countPatternViews(ctx),
    countPatternChoices(ctx, current),
  ]);

  return (
    <>
      <PatternFilters
        current={current}
        viewCounts={viewCounts}
        choiceCounts={choiceCounts}
        shownCount={cards.length}
      />
      <div
        className={cn(
          "flex flex-col gap-space-3",
          cards.length > 0 && "border-t pt-space-3",
        )}
      >
        <ResultCount count={cards.length}>
          {t("patternCount", { count: cards.length })}
        </ResultCount>
        {cards.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-space-4">
            {cards}
          </ul>
        ) : (
          // Nothing found is for the filters to say, with a way out.
          !isNarrowed({ current, noFilters, hrefOf: patternsHref }) && (
            <NoPatterns current={current} counts={viewCounts} />
          )
        )}
      </div>
    </>
  );
}

/** A card for each pattern `current` shows, by name. */
async function patternCards(ctx: MemberContext, current: PatternSearch) {
  const filter = {
    search: current.q,
    difficulties: current.difficulties,
    contents: current.contents,
    archived: current.archived,
  };
  if (current.view === "ready") {
    const ready = await browseReadyPatterns(ctx, filter);
    return ready.map((pattern) => (
      <ReadyPatternCard key={pattern.id} pattern={pattern} />
    ));
  }
  const terminology = await getStitchTerminology(ctx);
  const making = await browseMakingPatterns(ctx, terminology, filter);
  return making.map((pattern) => (
    <MakingPatternCard key={pattern.id} pattern={pattern} />
  ));
}

/** Why a whole view is empty, and where the patterns are, if there are any. */
function NoPatterns({
  current,
  counts,
}: {
  current: PatternSearch;
  counts: Record<PatternView, number>;
}) {
  const t = useTranslations("Patterns");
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
