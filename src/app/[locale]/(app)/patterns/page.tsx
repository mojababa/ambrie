import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  PatternFilters,
  type PatternSearchParams,
} from "@/components/patterns/pattern-filters";
import { PatternListRow } from "@/components/patterns/pattern-list-row";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { browsePatterns } from "@/server/patterns/browse";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.patterns");
  return { title: t("title") };
}

type SearchParams = Record<string, string | string[] | undefined>;

function parseSearchParams(params: SearchParams): PatternSearchParams {
  const one = (value: SearchParams[string]) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  return {
    q: one(params.q),
    content: one(params.content),
    archived: one(params.archived) === "1",
  };
}

export default function PatternsPage({
  searchParams,
}: PageProps<"/[locale]/patterns">) {
  const t = useTranslations();
  return (
    <main className="flex flex-col gap-space-6">
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <h1 className="text-title-lg">{t("AppPages.patterns.title")}</h1>
        <Link href="/patterns/new" className={buttonVariants()}>
          {t("Patterns.newPattern")}
        </Link>
      </div>
      <Suspense fallback={<Loader />}>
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
  const current = parseSearchParams(params);
  const patterns = await browsePatterns(ctx, {
    search: current.q,
    contentType: current.content,
    archived: current.archived,
  });

  return (
    <>
      <PatternFilters current={current} />
      {patterns.length ? (
        // 10px is the design system's own gap between rows.
        <ul className="flex flex-col gap-2.5">
          {patterns.map((pattern) => (
            <PatternListRow key={pattern.id} pattern={pattern} />
          ))}
        </ul>
      ) : current.q || current.content ? (
        <EmptyState kind="search" />
      ) : current.archived ? (
        <EmptyStateInline>{t("noArchived")}</EmptyStateInline>
      ) : (
        <EmptyState kind="patterns" />
      )}
    </>
  );
}
