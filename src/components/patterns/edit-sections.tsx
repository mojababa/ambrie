"use client";

import { useTranslations } from "next-intl";
import { Activity, useRef, type ReactNode } from "react";

import { LeaveGuard } from "@/components/forms/leave-guard";
import { chipStyle } from "@/components/ui/filter-chips";
import { patternSections, type PatternSection } from "@/lib/pattern-edit";
import { hasUnsaved, type PatternWriting } from "@/lib/pattern-unsaved";
import type { PatternText } from "@/lib/patterns";

import { TestedButton } from "./tested-button";
import { useEditPlace } from "./use-edit-place";

/**
 * A pattern's edit page under its header: a row of buttons that ends in
 * Tested, the section they open, and beside it, the same in every section,
 * `children`. A section that isn't open is hidden, not gone, so what was
 * typed there stays. Leaving the page asks first when that isn't what's
 * `saved`.
 */
export function EditSections({
  patternId,
  tested,
  saved,
  sections,
  children,
}: {
  patternId: string;
  tested: boolean;
  saved: PatternWriting;
  sections: Record<PatternSection, ReactNode>;
  children: ReactNode;
}) {
  const t = useTranslations("Patterns.sections");
  const [{ section: open }, goTo] = useEditPlace(patternId);
  const pageRef = useRef<HTMLDivElement>(null);

  return (
    <LeaveGuard
      isUnsaved={() =>
        pageRef.current !== null && hasUnsaved(typedIn(pageRef.current), saved)
      }
    >
      <div ref={pageRef} className="@container flex flex-col gap-space-5">
        <div className="flex flex-wrap gap-space-2">
          {/* In one row with Tested, which isn't a section. */}
          <div role="group" aria-label={t("label")} className="contents">
            {patternSections.map((section) => (
              <button
                key={section}
                type="button"
                aria-pressed={section === open}
                onClick={() => goTo({ section })}
                className={chipStyle}
              >
                {t(section)}
              </button>
            ))}
          </div>
          <TestedButton patternId={patternId} tested={tested} />
        </div>
        {/* The section's own columns, then the right one, which goes under them
            where there's no room for it beside them. */}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-space-5 @min-[1000px]:grid-cols-[minmax(0,1fr)_300px] @min-[1120px]:grid-cols-[minmax(0,1fr)_340px] @min-[1400px]:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0">
            {patternSections.map((section) => (
              <Activity
                key={section}
                mode={section === open ? "visible" : "hidden"}
              >
                {sections[section]}
              </Activity>
            ))}
          </div>
          {/* In two columns, the first, the longest, has one to itself. */}
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-space-5 @min-[720px]:grid-cols-2 @min-[720px]:grid-rows-[auto_1fr] @min-[720px]:*:first:row-span-2 @min-[1000px]:grid-cols-[minmax(0,1fr)] @min-[1000px]:grid-rows-none @min-[1000px]:*:first:row-span-1">
            {children}
          </div>
        </div>
      </div>
    </LeaveGuard>
  );
}

/**
 * What the forms in `page` hold. It's read from the page, not from the forms'
 * own state: a hidden section can't report what it holds. Right after the page
 * loads, hidden sections aren't there yet.
 */
function typedIn(page: HTMLElement): Parameters<typeof hasUnsaved>[0] {
  const text = (name: PatternText) =>
    page.querySelector<HTMLTextAreaElement>(`textarea[name="${name}"]`)?.value;
  const inputs = (name: string) => [
    ...page.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`),
  ];
  const labels = inputs("linkLabel");
  return {
    overview: text("overview"),
    gauge: text("gauge"),
    abbreviations: text("abbreviations"),
    finishing: text("finishing"),
    links: inputs("linkUrl").map(({ value }, row) => ({
      url: value,
      label: labels[row]?.value ?? "",
    })),
  };
}
