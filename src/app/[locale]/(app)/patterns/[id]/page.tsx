import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { StoredImage } from "@/components/app/stored-image";
import { InstructionsView } from "@/components/patterns/instructions-view";
import { MaterialsList } from "@/components/patterns/materials-list";
import { PatternFacts } from "@/components/patterns/pattern-facts";
import { PatternFiles } from "@/components/patterns/pattern-files";
import { PatternViewer } from "@/components/patterns/pattern-viewer";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Loader } from "@/components/ui/loader";
import { embedUrl, linkSite } from "@/lib/pattern-links";
import { getAttachments } from "@/server/patterns/attachments";
import { getInstructions } from "@/server/patterns/instructions";
import { getMaterialSlots } from "@/server/patterns/materials";
import { getPattern } from "@/server/patterns/patterns";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.patterns");
  return { title: t("title") };
}

export default function PatternPage({
  params,
}: PageProps<"/[locale]/patterns/[id]">) {
  const t = useTranslations("Patterns.pattern");
  return (
    <main className="flex flex-col gap-space-6">
      <BackLink href="/patterns">{t("backToPatterns")}</BackLink>
      <Suspense fallback={<Loader />}>
        <PatternDetails params={params} />
      </Suspense>
    </main>
  );
}

async function PatternDetails({ params }: { params: Promise<{ id: string }> }) {
  const [t, tMaterials, tInstructions, tFiles, ctx, { id }] = await Promise.all(
    [
      getTranslations("Patterns.pattern"),
      getTranslations("Patterns.materials"),
      getTranslations("Patterns.instructions"),
      getTranslations("Patterns.files"),
      requireWorkspaceContext(),
      params,
    ],
  );
  const [pattern, slots, parts, attachments] = await Promise.all([
    getPattern(ctx, id),
    getMaterialSlots(ctx, id),
    getInstructions(ctx, id),
    getAttachments(ctx, id),
  ]);
  if (!pattern) notFound();
  const cover = attachments.find((attachment) => attachment.cover);

  return (
    <PatternViewer
      links={pattern.links.map((link) => ({
        id: link.id,
        url: link.url,
        title: link.label || linkSite(link.url),
        embed: embedUrl(link.url),
      }))}
    >
      {cover && (
        <StoredImage
          fileId={cover.id}
          alt={tFiles("coverOf", { name: pattern.name })}
          className="max-h-80 w-full rounded-card border object-cover"
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-space-3">
        <div className="flex min-w-0 flex-col gap-space-1">
          <h1 className="text-title-lg break-words">{pattern.name}</h1>
          <PatternFacts pattern={pattern} />
        </div>
        <div className="flex flex-wrap gap-space-3">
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
        </div>
      </div>
      {pattern.archived && <Notice tone="calm">{t("archivedNotice")}</Notice>}
      <section className="flex flex-col gap-space-3">
        <h2 className="text-title-md">{t("overview")}</h2>
        {pattern.overview ? (
          <p className="break-words whitespace-pre-wrap">{pattern.overview}</p>
        ) : (
          <EmptyStateInline>{t("noOverview")}</EmptyStateInline>
        )}
      </section>
      <section
        aria-label={tMaterials("title")}
        className="flex flex-col gap-space-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-space-3">
          <h2 className="text-title-md">{tMaterials("title")}</h2>
          <Link
            href={`/patterns/${pattern.id}/materials`}
            className={buttonVariants({ variant: "outline" })}
          >
            {slots.length ? tMaterials("edit") : tMaterials("list")}
          </Link>
        </div>
        {slots.length ? (
          <MaterialsList slots={slots} />
        ) : (
          <EmptyStateInline>{tMaterials("none")}</EmptyStateInline>
        )}
      </section>
      <section
        aria-label={tInstructions("title")}
        className="flex flex-col gap-space-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-space-3">
          <h2 className="text-title-md">{tInstructions("title")}</h2>
          <Link
            href={`/patterns/${pattern.id}/instructions`}
            className={buttonVariants({ variant: "outline" })}
          >
            {parts.length ? tInstructions("edit") : tInstructions("write")}
          </Link>
        </div>
        {parts.length ? (
          <InstructionsView parts={parts} />
        ) : (
          <EmptyStateInline>{tInstructions("none")}</EmptyStateInline>
        )}
      </section>
      <PatternFiles patternId={pattern.id} attachments={attachments} />
    </PatternViewer>
  );
}
