import { useTranslations } from "next-intl";

import { skeinDots, skeinTotals, type ItemMeasure } from "@/lib/materials";
import { fromSkeinParts, toSkeinParts } from "@/lib/skeins";
import { cn } from "@/lib/utils";

import { Swatch } from "./swatch";

// What goes with an amount on hand of a material counted in skeins, on a
// card, in the list and on a variant's page. For others both are nothing.

/**
 * The grams and metres in `skeins`, when a skein's are known. Less than a
 * skein is already written in grams, which aren't repeated.
 */
export function SkeinTotals({
  skeins,
  measure,
}: {
  skeins: number;
  measure: ItemMeasure;
}) {
  const t = useTranslations("Inventory");
  const { grams: total, meters } = skeinTotals(skeins, measure);
  const parts = toSkeinParts(skeins, measure.gramsPerSkein);
  const grams = parts?.grams && !parts.skeins ? null : total;
  if (grams === null && meters === null) return null;
  return (
    <span className="text-caption font-normal text-ink-muted">
      {grams !== null && meters !== null
        ? t("skeinTotals.both", { grams, meters })
        : grams !== null
          ? t("skeinTotals.grams", { grams })
          : meters !== null && t("skeinTotals.meters", { meters })}
    </span>
  );
}

/** More dots than fit in a row on the widest card or section. */
const maxDots = 30;

/** The design's own sizes; they have no token. */
const dotSizes = {
  small: { row: "h-3.5", dot: "size-3.5" },
  large: { row: "h-5.5", dot: "size-5.5" },
};

/**
 * A dot per full skein and a half one for a part, in one row: those that
 * don't fit are left out. Decoration: the amount is written beside them.
 */
export function SkeinDots({
  skeins,
  measure: { unit, gramsPerSkein },
  color,
  size = "small",
}: {
  skeins: number;
  measure: ItemMeasure;
  /** The variant's. */
  color: string;
  size?: keyof typeof dotSizes;
}) {
  if (unit !== "skein") return null;
  const { full, half } = skeinDots(roundedAsWritten(skeins, gramsPerSkein));
  if (!full && !half) return null;
  const { row, dot: dotSize } = dotSizes[size];
  const dot = cn("rounded-pill", dotSize);
  return (
    <div
      aria-hidden
      data-slot="skein-dots"
      className={cn("flex flex-wrap gap-1.5 overflow-hidden", row)}
    >
      {Array.from({ length: Math.min(full, maxDots) }, (_, index) => (
        <Swatch key={index} color={color} className={dot} />
      ))}
      {half && (
        <span
          className={cn(dot, "border border-ink/20")}
          style={{
            // The empty half is the empty part of a progress bar, so that
            // it shows beside white.
            background: `linear-gradient(90deg, ${color} 50%, var(--surface-track) 50%)`,
          }}
        />
      )}
    </div>
  );
}

/** `skeins` rounded as the amount is written, for the dots to agree with it. */
function roundedAsWritten(
  skeins: number,
  gramsPerSkein: number | null,
): number {
  const parts = toSkeinParts(skeins, gramsPerSkein);
  return parts && gramsPerSkein ? fromSkeinParts(parts, gramsPerSkein) : skeins;
}
