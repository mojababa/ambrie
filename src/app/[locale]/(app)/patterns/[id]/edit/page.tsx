import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AttachmentsEditor } from "@/components/patterns/attachments-editor";
import { PatternDetailsDialog } from "@/components/patterns/details-dialog";
import { LinksForm } from "@/components/patterns/links-form";
import { NotesForm } from "@/components/patterns/notes-form";
import { PatternFacts } from "@/components/patterns/pattern-facts";
import { PatternLifecycleButtons } from "@/components/patterns/pattern-lifecycle-buttons";
import { PatternThumbnail } from "@/components/patterns/pattern-thumbnail";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { getAttachments } from "@/server/patterns/attachments";
import { getInstructions } from "@/server/patterns/instructions";
import { getMaterialSlots } from "@/server/patterns/materials";
import { getPattern, type Pattern } from "@/server/patterns/patterns";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Patterns.pattern");
  return { title: t("editTitle") };
}

export default function EditPatternPage({
  params,
}: PageProps<"/[locale]/patterns/[id]/edit">) {
  return (
    <main className="flex flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <EditPattern params={params} />
      </Suspense>
    </main>
  );
}

/** Everything about a pattern, each part of it saved on its own. */
async function EditPattern({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    params,
  ]);
  const [pattern, slots, parts, attachments] = await Promise.all([
    getPattern(ctx, id),
    getMaterialSlots(ctx, id),
    getInstructions(ctx, id),
    getAttachments(ctx, id),
  ]);
  if (!pattern) notFound();

  return (
    <>
      <BackLink href={`/patterns/${pattern.id}`}>
        {t("pattern.backToPattern")}
      </BackLink>
      <EditHeader
        pattern={pattern}
        coverId={attachments.find((attachment) => attachment.cover)?.id}
      />
      {pattern.archived && (
        <Notice tone="calm">{t("pattern.archivedNotice")}</Notice>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-space-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-space-5">
          <WrittenPanel
            title={t("materials.title")}
            empty={slots.length ? undefined : t("materials.none")}
            href={`/patterns/${pattern.id}/materials`}
            action={slots.length ? t("materials.edit") : t("materials.list")}
          />
          <WrittenPanel
            title={t("instructions.title")}
            empty={parts.length ? undefined : t("instructions.none")}
            href={`/patterns/${pattern.id}/instructions`}
            action={
              parts.length ? t("instructions.edit") : t("instructions.write")
            }
          />
        </div>
        <div className="flex min-w-0 flex-col gap-space-5">
          <Panel title={t("files.withLinks")}>
            <p className="text-small text-ink-muted">{t("files.intro")}</p>
            <AttachmentsEditor
              patternId={pattern.id}
              attachments={attachments}
            />
            <div className="mt-space-2 border-t pt-space-5">
              <LinksForm patternId={pattern.id} links={pattern.links} />
            </div>
          </Panel>
          <Panel title={t("pattern.overview")}>
            <NotesForm patternId={pattern.id} overview={pattern.overview} />
          </Panel>
          <div className="flex flex-col gap-space-3 pt-space-3">
            <p className="text-small text-ink-muted">{t("lifecycle.hint")}</p>
            <PatternLifecycleButtons
              id={pattern.id}
              archived={pattern.archived}
            />
          </div>
        </div>
      </div>
    </>
  );
}

/** The pattern's cover, name and facts, with the pen that changes them. */
function EditHeader({
  pattern,
  coverId,
}: {
  pattern: Pattern;
  coverId?: string;
}) {
  const t = useTranslations("Patterns.files");
  return (
    <header className="flex items-center gap-space-4">
      <PatternThumbnail
        size="lg"
        coverId={coverId}
        alt={t("coverOf", { name: pattern.name })}
      />
      <div className="flex min-w-0 flex-col gap-space-1">
        <div className="flex items-start gap-space-2">
          <h1 className="min-w-0 text-title-lg break-words">{pattern.name}</h1>
          <PatternDetailsDialog
            pattern={{
              id: pattern.id,
              name: pattern.name,
              difficulty: pattern.difficulty,
              estimatedHours: pattern.estimatedHours,
            }}
          />
        </div>
        <PatternFacts pattern={pattern} />
      </div>
    </header>
  );
}

/** The way to a page of its own where a part of the pattern is written. */
function WrittenPanel({
  title,
  empty,
  href,
  action,
}: {
  title: string;
  /** What to say when nothing is written there yet. */
  empty?: string;
  href: string;
  action: string;
}) {
  return (
    <Panel title={title}>
      {empty && <EmptyStateInline>{empty}</EmptyStateInline>}
      <Link
        href={href}
        className={buttonVariants({
          variant: "outline",
          className: "self-start",
        })}
      >
        {action}
      </Link>
    </Panel>
  );
}
