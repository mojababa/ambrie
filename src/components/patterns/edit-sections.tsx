"use client";

import { useTranslations } from "next-intl";
import { Activity, type ReactNode } from "react";

import { chipStyle } from "@/components/ui/filter-chips";
import { patternSections, type PatternSection } from "@/lib/pattern-edit";

import { useEditPlace } from "./use-edit-place";

/**
 * A pattern's edit page under its header: a row of buttons, the section
 * they open, and beside it, the same in every section, `children`. A
 * section that isn't open is hidden, not gone, so what was typed there
 * stays.
 */
export function EditSections({
  patternId,
  sections,
  children,
}: {
  patternId: string;
  sections: Record<PatternSection, ReactNode>;
  children: ReactNode;
}) {
  const t = useTranslations("Patterns.sections");
  const [{ section: open }, goTo] = useEditPlace(patternId);

  return (
    <div className="@container flex flex-col gap-space-5">
      <div
        role="group"
        aria-label={t("label")}
        className="flex flex-wrap gap-space-2"
      >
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
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-space-5 @min-[720px]:grid-cols-2 @min-[1000px]:grid-cols-[minmax(0,1fr)]">
          {children}
        </div>
      </div>
    </div>
  );
}
