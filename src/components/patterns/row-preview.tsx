"use client";

import { useFormatter, useTranslations } from "next-intl";

import { Notice } from "@/components/ui/notice";
import {
  loopLabels,
  stitchLabel,
  type ParsedRow,
} from "@/lib/notation/crochet";
import type { Terminology } from "@/lib/notation/terminology";
import { cn } from "@/lib/utils";

/** The stitches a row adds up to, and the different count expected of it. */
export type CountMismatch = { parsed: number; expected: number };

/**
 * The stitches `row` adds up to and the `expected` count, when the row was
 * read as stitches and they differ.
 */
export function countMismatch(
  row: ParsedRow,
  expected: number | null,
): CountMismatch | null {
  if (row.status !== "parsed" || expected === null) return null;
  if (row.stitchCount === expected) return null;
  return { parsed: row.stitchCount, expected };
}

/** A warning that a row's stitches don't add up to its expected count. */
export function CountMismatchWarning({
  id,
  mismatch,
  className,
}: {
  id?: string;
  mismatch: CountMismatch;
  className?: string;
}) {
  const t = useTranslations("Patterns.instructions");
  const format = useFormatter();
  return (
    <Notice tone="low" id={id} className={className}>
      {t("mismatch", {
        parsed: format.number(mismatch.parsed),
        expected: format.number(mismatch.expected),
      })}
    </Notice>
  );
}

/**
 * The stitches a row's instruction reads as, one by one, and how many it
 * leaves; or that it isn't read as stitches.
 */
export function RowPreview({
  row,
  terminology,
}: {
  row: ParsedRow;
  terminology: Terminology;
}) {
  const t = useTranslations("Patterns.instructions");
  if (row.status === "unparseable") {
    return (
      <p className="text-small text-ink-muted">
        {row.tokens.length > 0 && t("notRead")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-small text-ink-muted">
        {t("readsAs", { count: row.stitchCount })}
      </p>
      <ol aria-label={t("preview")} className="flex flex-wrap gap-space-1">
        {row.tokens.map((token, index) => (
          <li
            key={index}
            className={cn(
              "rounded-sm border border-transparent bg-surface-track px-space-2 py-0.5 text-caption",
              // Leaves no stitch of its own (a ring, chain or slip stitch).
              token.count === 0 &&
                "border-dashed border-border-strong bg-transparent",
            )}
          >
            {stitchLabel(token, terminology)}
            {token.loop && (
              <span className="ml-space-1 text-ink-muted">
                {loopLabels[token.loop]}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
