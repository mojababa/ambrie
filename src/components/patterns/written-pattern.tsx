"use client";

import { ExternalLink, FileText, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useState, type ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cardStyle } from "@/components/ui/styles";
import {
  abbreviationsIn,
  type Abbreviation,
} from "@/lib/notation/abbreviations";
import type { Terminology } from "@/lib/notation/terminology";
import { translateTerms } from "@/lib/notation/translate";
import type { ViewedLink } from "@/lib/pattern-links";
import { instructionsOf, isWritten } from "@/lib/patterns";
import { cn } from "@/lib/utils";
import type { PatternAttachment } from "@/server/patterns/attachments";
import type { PatternPart } from "@/server/patterns/instructions";
import type { MaterialSlot } from "@/server/patterns/materials";
import type { Pattern } from "@/server/patterns/patterns";

import { AbbreviationList } from "./abbreviation-list";
import { InstructionsView } from "./instructions-view";
import { MaterialsList } from "./materials-list";
import { TermsSwitch } from "./terms-switch";

/**
 * A pattern as it's followed, from what it calls for to its finishing. What
 * has nothing in it is left out, a part without rows too. With nothing
 * written at all, it leads to where the pattern is: its first PDF, or else
 * its first link.
 *
 * What names stitches can be read in the other terms than the maker's own,
 * `terminology`, which it's taken to be written in.
 *
 * It's also what a printed pattern is, after its name. On paper, the columns
 * around its rows are blocks: not every browser keeps a row whole inside a
 * flex box that runs over pages.
 */
export function WrittenPattern({
  pattern,
  slots,
  parts,
  terminology,
  attachments,
  links,
}: {
  pattern: Pattern;
  slots: MaterialSlot[];
  parts: PatternPart[];
  terminology: Terminology;
  attachments: PatternAttachment[];
  links: ViewedLink[];
}) {
  const t = useTranslations("Patterns.sections");
  // Unset, it's the setting, also when that changes while the page is kept.
  const [chosen, setChosen] = useState<Terminology>();
  const shown = chosen ?? terminology;
  // Next.js keeps the page when it's left: the next visit starts anew.
  useLayoutEffect(() => () => setChosen(undefined), []);

  const partsWithRows = parts.filter((part) => part.rows.length > 0);
  const abbreviations = abbreviationsIn(
    instructionsOf(partsWithRows),
    terminology,
    shown,
  );
  /** Everything the switch changes, but for the automatic abbreviations. */
  function textsIn(terms: Terminology) {
    const translate = (text: string) =>
      translateTerms(text, terminology, terms);
    return {
      gauge: translate(pattern.gauge),
      own: translate(pattern.abbreviations),
      finishing: translate(pattern.finishing),
      shownParts: partsWithRows.map((part) => ({
        ...part,
        rows: part.rows.map((row) => ({
          ...row,
          instruction: translate(row.instruction),
          note: translate(row.note),
        })),
      })),
    };
  }
  const texts = { us: textsIn("us"), uk: textsIn("uk") };
  const { gauge, own, finishing, shownParts } = texts[shown];
  const switchable = JSON.stringify(texts.us) !== JSON.stringify(texts.uk);

  if (!isWritten(pattern, slots, parts)) {
    return (
      <PatternElsewhere
        patternId={pattern.id}
        pdf={attachments.find((attachment) => attachment.kind === "pdf")}
        link={links.at(0)}
      />
    );
  }
  return (
    <div
      className={cn(
        cardStyle,
        "flex flex-col gap-space-7 p-space-5 sm:p-space-6",
        "print:block print:space-y-space-7 print:border-0 print:bg-transparent print:p-0",
      )}
    >
      {switchable && <TermsSwitch shown={shown} onChange={setChosen} />}
      {slots.length > 0 && (
        <WrittenSection title={t("calls-for")}>
          <MaterialsList slots={slots} />
        </WrittenSection>
      )}
      <TextSection title={t("gauge")} text={gauge} />
      <AbbreviationsSection
        abbreviations={abbreviations}
        own={own}
        terminology={shown}
      />
      {partsWithRows.length > 0 && (
        <WrittenSection title={t("parts")} titleClassName="print:hidden">
          <InstructionsView title={t("parts")} parts={shownParts} />
        </WrittenSection>
      )}
      <TextSection title={t("finishing")} text={finishing} />
    </div>
  );
}

/** A section of free text, left out when there's none. */
export function TextSection({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <WrittenSection title={title}>
      <WrittenText>{text}</WrittenText>
    </WrittenSection>
  );
}

/**
 * The automatic `abbreviations`, in `terminology`, then the maker's `own`.
 * Left out when there are neither.
 */
export function AbbreviationsSection({
  abbreviations,
  own,
  terminology,
}: {
  abbreviations: Abbreviation[];
  own: string;
  terminology: Terminology;
}) {
  const t = useTranslations("Patterns.sections");
  if (!abbreviations.length && !own) return null;
  return (
    <WrittenSection title={t("abbreviations")}>
      {abbreviations.length > 0 && (
        <AbbreviationList
          abbreviations={abbreviations}
          terminology={terminology}
        />
      )}
      {own && <WrittenText>{own}</WrittenText>}
    </WrittenSection>
  );
}

/** One section of a written pattern, or of a project's copy, under its `title`. */
function WrittenSection({
  title,
  titleClassName = "keep-with-next",
  children,
}: {
  title: string;
  /** On paper: kept with what follows, unless that shows it itself. */
  titleClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-space-3 print:block print:space-y-space-3"
    >
      <h2 className={cn("text-title-md", titleClassName)}>{title}</h2>
      {children}
    </section>
  );
}

/** Free text as the maker typed it, line breaks and all. */
export function WrittenText({ children }: { children: string }) {
  return <p className="break-words whitespace-pre-wrap">{children}</p>;
}

/** The way to a pattern that isn't written here, or that there's none yet. */
function PatternElsewhere({
  patternId,
  pdf,
  link,
}: {
  patternId: string;
  pdf: PatternAttachment | undefined;
  link: ViewedLink | undefined;
}) {
  const t = useTranslations("Patterns");
  if (pdf) {
    return (
      <ElsewhereCard icon={FileText} title={pdf.name}>
        <Link
          href={`/patterns/${patternId}/files/${pdf.id}`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("elsewhere.openPdf")}
        </Link>
      </ElsewhereCard>
    );
  }
  if (link) {
    return (
      <ElsewhereCard icon={ExternalLink} title={link.title}>
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          {t("elsewhere.openLink")}
          <span className="sr-only">{t("pattern.opensInNewTab")}</span>
        </a>
      </ElsewhereCard>
    );
  }
  return (
    <EmptyState
      kind="patterns"
      title={t("elsewhere.none")}
      hint={t("elsewhere.noneHint")}
    />
  );
}

/** What a pattern that isn't written here is in, over the way to open it. */
function ElsewhereCard({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  const t = useTranslations("Patterns.elsewhere");
  return (
    <div
      className={cn(
        cardStyle,
        "flex items-center gap-space-6 p-space-5 sm:p-space-6",
      )}
    >
      {/* Only decoration, where the column has room for it: not on a phone,
          nor as soon as there are two columns. */}
      <span className="hidden aspect-4/3 w-2/5 shrink-0 items-center justify-center rounded-card-sm bg-surface-track sm:flex lg:hidden xl:flex">
        <Icon aria-hidden className="size-10" />
      </span>
      <div className="flex min-w-0 flex-col items-start gap-space-3">
        <h2 className="text-title-md wrap-anywhere">{title}</h2>
        <p className="text-ink-secondary">{t("intro")}</p>
        {children}
      </div>
    </div>
  );
}
