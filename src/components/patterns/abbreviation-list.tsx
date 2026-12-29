import { useTranslations } from "next-intl";

import type { Abbreviation } from "@/lib/notation/abbreviations";
import type { Terminology } from "@/lib/notation/terminology";

/** Abbreviations in `terminology`, each with its full name. */
export function AbbreviationList({
  abbreviations,
  terminology,
}: {
  abbreviations: Abbreviation[];
  terminology: Terminology;
}) {
  const t = useTranslations("Patterns.abbreviations");

  function fullName(abbreviation: Abbreviation): string {
    if (abbreviation.kind === "loop") return t(`loops.${abbreviation.loop}`);
    const { stitch, base } = abbreviation;
    const name = t(`stitches.${stitch}`, { terminology });
    if (!base) return name;
    return t("ofStitch", {
      name,
      stitch: t(`stitches.${base}`, { terminology }),
    });
  }

  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-space-4 gap-y-space-1">
      {abbreviations.map((abbreviation) => (
        <div key={abbreviation.label} className="contents">
          <dt className="font-semibold">{abbreviation.label}</dt>
          <dd className="break-words text-ink-secondary">
            {fullName(abbreviation)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
