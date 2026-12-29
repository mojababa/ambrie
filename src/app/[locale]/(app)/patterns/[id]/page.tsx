import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { cache, Suspense } from "react";

import { CopyButton } from "@/components/patterns/copy-button";
import { MadeProjects } from "@/components/patterns/made-projects";
import { PatternAside } from "@/components/patterns/pattern-aside";
import { PatternCover } from "@/components/patterns/pattern-cover";
import { PatternFacts } from "@/components/patterns/pattern-facts";
import { PrintButton } from "@/components/patterns/print-button";
import {
  WrittenPattern,
  WrittenText,
} from "@/components/patterns/written-pattern";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { viewedLinks } from "@/lib/pattern-links";
import { listHrefOf } from "@/lib/pattern-search";
import { isWritten } from "@/lib/patterns";
import { cn } from "@/lib/utils";
import { getStitchTerminology } from "@/server/accounts/preferences";
import { getAttachments } from "@/server/patterns/attachments";
import { getInstructions } from "@/server/patterns/instructions";
import { getMaterialSlots } from "@/server/patterns/materials";
import { getPattern, type Pattern } from "@/server/patterns/patterns";
import { getProjectsMadeFrom } from "@/server/projects/projects";
import {
  currentWorkspaceContext,
  requireWorkspaceContext,
} from "@/server/session";

/** Read once per request, for the title and the page. */
const readPattern = cache(getPattern);

/**
 * The title is the pattern's name alone, without the app's: browsers name a
 * PDF saved from the print window after it.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/patterns/[id]">): Promise<Metadata> {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("AppPages.patterns"),
    // The page redirects when there's no one to read it for.
    currentWorkspaceContext(),
    params,
  ]);
  const pattern = ctx && (await readPattern(ctx, id));
  return { title: pattern ? { absolute: pattern.name } : t("title") };
}

export default function PatternPage({
  params,
}: PageProps<"/[locale]/patterns/[id]">) {
  return (
    <main className="flex flex-col gap-space-6 print:block print:space-y-space-6">
      <Suspense fallback={<Loader />}>
        <PatternDetails params={params} />
      </Suspense>
    </main>
  );
}

/**
 * The pattern to read, beside everything about it. Printed, it's the name
 * and the written pattern alone, whichever way it's printed: the rest is
 * hidden on paper (`print:hidden`).
 */
async function PatternDetails({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    params,
  ]);
  const [pattern, slots, parts, terminology, attachments, projects] =
    await Promise.all([
      readPattern(ctx, id),
      getMaterialSlots(ctx, id),
      getInstructions(ctx, id),
      getStitchTerminology(ctx),
      getAttachments(ctx, id),
      getProjectsMadeFrom(ctx, id),
    ]);
  if (!pattern) notFound();
  const links = viewedLinks(pattern.links);
  const written = isWritten(pattern, slots, parts);

  return (
    <>
      <BackLink href={listHrefOf(pattern)} className="print:hidden">
        {t("pattern.backToPatterns")}
      </BackLink>
      <PatternHeader pattern={pattern} printable={written} />
      {pattern.archived && (
        <Notice tone="calm" className="print:hidden">
          {t("pattern.archivedNotice")}
        </Notice>
      )}
      {!pattern.tested && (
        <Notice tone="calm" className="print:hidden">
          {t("pattern.makingNotice")}
        </Notice>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-space-5 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_420px] print:block">
        {/* Only as tall as it is; the other column runs all the way down, for
            a video to stay in view in it. */}
        <div
          className={cn("min-w-0 lg:self-start", !written && "print:hidden")}
        >
          <WrittenPattern
            pattern={pattern}
            slots={slots}
            parts={parts}
            terminology={terminology}
            attachments={attachments}
            links={links}
          />
        </div>
        <PatternAside
          patternId={pattern.id}
          attachments={attachments}
          links={links}
          cover={
            <PatternCover
              coverId={attachments.find((attachment) => attachment.cover)?.id}
              alt={t("files.coverOf", { name: pattern.name })}
              className="rounded-card border"
            />
          }
        >
          <MadeProjects projects={projects} archived={pattern.archived} />
          <Panel title={t("pattern.overview")}>
            {pattern.overview ? (
              <WrittenText>{pattern.overview}</WrittenText>
            ) : (
              <EmptyStateInline>{t("pattern.noOverview")}</EmptyStateInline>
            )}
          </Panel>
        </PatternAside>
      </div>
    </>
  );
}

/** The pattern's name and facts, and the ways on from here. */
function PatternHeader({
  pattern,
  printable,
}: {
  pattern: Pattern;
  printable: boolean;
}) {
  const t = useTranslations("Patterns.pattern");
  return (
    <header className="flex flex-wrap items-start justify-between gap-space-3">
      <div className="flex min-w-0 flex-col gap-space-2">
        <h1 className="text-title-lg break-words">{pattern.name}</h1>
        <PatternFacts pattern={pattern} className="print:hidden" />
      </div>
      <div className="flex flex-wrap items-start gap-space-3 print:hidden">
        {!pattern.archived && (
          <Link
            href={`/projects/new?pattern=${pattern.id}`}
            className={buttonVariants()}
          >
            {t("startProject")}
          </Link>
        )}
        <Link
          href={`/patterns/${pattern.id}/edit`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("edit")}
        </Link>
        {printable && <PrintButton />}
        <CopyButton patternId={pattern.id} />
      </div>
    </header>
  );
}
