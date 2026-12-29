import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AbbreviationList } from "@/components/patterns/abbreviation-list";
import { AttachmentsEditor } from "@/components/patterns/attachments-editor";
import { PatternDetailsDialog } from "@/components/patterns/details-dialog";
import { EditSections } from "@/components/patterns/edit-sections";
import { InstructionsEditor } from "@/components/patterns/instructions-editor";
import { LinksForm } from "@/components/patterns/links-form";
import { MaterialsEditor } from "@/components/patterns/materials-editor";
import { PatternFacts } from "@/components/patterns/pattern-facts";
import { PatternLifecycleButtons } from "@/components/patterns/pattern-lifecycle-buttons";
import { PatternThumbnail } from "@/components/patterns/pattern-thumbnail";
import { PatternTextForm } from "@/components/patterns/text-form";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { abbreviationsIn } from "@/lib/notation/abbreviations";
import { noFilters, patternsHref } from "@/lib/pattern-search";
import { instructionsOf } from "@/lib/patterns";
import { getStitchTerminology } from "@/server/accounts/preferences";
import { getAttachments } from "@/server/patterns/attachments";
import { getInstructions } from "@/server/patterns/instructions";
import {
  getMaterialChoices,
  getMaterialSlots,
} from "@/server/patterns/materials";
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
  const [pattern, slots, choices, parts, terminology, attachments] =
    await Promise.all([
      getPattern(ctx, id),
      getMaterialSlots(ctx, id),
      getMaterialChoices(ctx),
      getInstructions(ctx, id),
      getStitchTerminology(ctx),
      getAttachments(ctx, id),
    ]);
  if (!pattern) notFound();
  const abbreviations = abbreviationsIn(instructionsOf(parts), terminology);

  return (
    <>
      <BackLink
        // Back to the view it's in.
        href={patternsHref({
          ...noFilters,
          q: "",
          view: pattern.tested ? "ready" : "making",
        })}
      >
        {t("pattern.backToPatterns")}
      </BackLink>
      <EditHeader
        pattern={pattern}
        coverId={attachments.find((attachment) => attachment.cover)?.id}
      />
      {pattern.archived && (
        <Notice tone="calm">{t("pattern.archivedNotice")}</Notice>
      )}
      <EditSections
        patternId={pattern.id}
        tested={pattern.tested}
        saved={pattern}
        sections={{
          "calls-for": (
            <Panel title={t("materials.title")}>
              <p className="text-small text-ink-muted">
                {t("materials.intro")}
              </p>
              <MaterialsEditor
                patternId={pattern.id}
                slots={slots}
                choices={choices}
              />
            </Panel>
          ),
          gauge: (
            <Panel title={t("sections.gauge")}>
              <PatternTextForm
                patternId={pattern.id}
                name="gauge"
                text={pattern.gauge}
                label={t("sections.gauge")}
                placeholder={t("gauge.placeholder")}
                save={t("gauge.save")}
              />
            </Panel>
          ),
          abbreviations: (
            <Panel title={t("sections.abbreviations")}>
              <p className="text-small text-ink-muted">
                {t("abbreviations.intro")}
              </p>
              {abbreviations.length ? (
                <AbbreviationList
                  abbreviations={abbreviations}
                  terminology={terminology}
                />
              ) : (
                <EmptyStateInline>{t("abbreviations.none")}</EmptyStateInline>
              )}
              <div className="mt-space-2 border-t pt-space-5">
                <PatternTextForm
                  patternId={pattern.id}
                  name="abbreviations"
                  text={pattern.abbreviations}
                  label={t("abbreviations.own")}
                  labelShown
                  placeholder={t("abbreviations.placeholder")}
                  save={t("abbreviations.save")}
                />
              </div>
            </Panel>
          ),
          parts: (
            <InstructionsEditor
              patternId={pattern.id}
              parts={parts}
              terminology={terminology}
            />
          ),
          finishing: (
            <Panel title={t("sections.finishing")}>
              <PatternTextForm
                patternId={pattern.id}
                name="finishing"
                text={pattern.finishing}
                label={t("sections.finishing")}
                placeholder={t("finishing.placeholder")}
                save={t("finishing.save")}
              />
            </Panel>
          ),
        }}
      >
        <Panel title={t("files.withLinks")}>
          <p className="text-small text-ink-muted">{t("files.intro")}</p>
          <AttachmentsEditor patternId={pattern.id} attachments={attachments} />
          <div className="mt-space-2 border-t pt-space-5">
            <LinksForm patternId={pattern.id} links={pattern.links} />
          </div>
        </Panel>
        <Panel title={t("pattern.overview")}>
          <PatternTextForm
            patternId={pattern.id}
            name="overview"
            text={pattern.overview}
            label={t("pattern.overview")}
            placeholder={t("pattern.overviewHint")}
            save={t("pattern.saveNotes")}
          />
        </Panel>
        <div className="flex flex-col gap-space-3 pt-space-3">
          <p className="text-small text-ink-muted">{t("lifecycle.hint")}</p>
          <PatternLifecycleButtons
            id={pattern.id}
            archived={pattern.archived}
          />
        </div>
      </EditSections>
    </>
  );
}

/**
 * The pattern's cover, name and facts, with the pen that changes them, and
 * the way to its page, the preview.
 */
function EditHeader({
  pattern,
  coverId,
}: {
  pattern: Pattern;
  coverId?: string;
}) {
  const t = useTranslations("Patterns");
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-space-6 gap-y-space-4">
      <div className="flex min-w-0 items-center gap-space-4">
        <PatternThumbnail
          coverId={coverId}
          alt={t("files.coverOf", { name: pattern.name })}
        />
        <div className="flex min-w-0 flex-col gap-space-2">
          <div className="flex items-start gap-space-2">
            <h1 className="min-w-0 text-title-lg break-words">
              {pattern.name}
            </h1>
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
      </div>
      <Link
        href={`/patterns/${pattern.id}`}
        className={buttonVariants({ variant: "outline" })}
      >
        {t("pattern.preview")}
      </Link>
    </header>
  );
}
