import { useId } from "react";

import { cardStyle } from "@/components/ui/styles";
import { skeinDots } from "@/lib/materials";
import { fromSkeinParts, toSkeinParts } from "@/lib/skeins";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";
import type { CategoryField } from "@/server/inventory/categories";

import { FieldLabels } from "./field-values";
import { Swatch } from "./swatch";
import {
  OnHand,
  SkeinTotals,
  useFullName,
  VariantLink,
  VariantName,
  VariantStatus,
  VariantSubtitle,
} from "./variant-parts";
import { VariantPicture } from "./variant-picture";

/**
 * A variant in the inventory's grid: its picture, names, details, how much
 * of it there is and whether that is spoken for. The whole card opens its
 * page, through the one link on its name. As a `preview` of one not saved
 * yet it has no page to open, and isn't in a list.
 */
export function VariantCard({
  variant,
  fields,
  preview = false,
  pickedPhoto,
}: {
  variant: BrowsedVariant;
  /** Its category's. */
  fields: CategoryField[];
  preview?: boolean;
  /** For a preview: the photo picked for it, if any. */
  pickedPhoto?: File;
}) {
  const { item, category, onHand, color } = variant;
  const itemNameId = useId();
  const fullName = useFullName(variant);
  const Card = preview ? "div" : "li";
  const Name = preview ? "p" : "h2";

  return (
    <Card
      className={cn(
        cardStyle,
        "relative flex min-w-0 flex-col overflow-hidden",
        !preview &&
          "transition-colors duration-motion-fast ease-settle hover:border-border-strong",
      )}
    >
      <VariantPicture
        photo={pickedPhoto ?? variant.photoId}
        name={fullName}
        color={color}
        placeholder={category.placeholder}
        className="border-b"
      />
      <div className="flex flex-1 flex-col gap-space-3 p-space-4">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-space-2">
            <Name className="min-w-0 font-heading text-title-sm break-words">
              {preview ? (
                <VariantName variant={variant} />
              ) : (
                <VariantLink variant={variant} itemNameId={itemNameId} />
              )}
            </Name>
            {/* The design system's own spacing, tighter than an eyebrow's. */}
            <span className="max-w-1/2 text-right text-eyebrow tracking-[0.8px] break-words text-ink-muted uppercase">
              {category.name}
            </span>
          </div>
          <VariantSubtitle variant={variant} itemNameId={itemNameId} />
        </div>
        <FieldLabels fields={fields} values={variant.fieldValues} />
        <div className="flex flex-col gap-space-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-space-3 gap-y-space-1">
            <span className="font-semibold">
              <OnHand variant={variant} />
            </span>
            <SkeinTotals variant={variant} />
          </div>
          {item.unit === "skein" && (
            <SkeinDots
              skeins={roundedAsWritten(onHand, item.gramsPerSkein)}
              color={color}
            />
          )}
        </div>
        <div className="mt-auto border-t pt-space-3 text-small">
          <VariantStatus variant={variant} />
        </div>
      </div>
    </Card>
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

/** More dots than fit in a row on the widest card. */
const maxDots = 30;

/**
 * A dot per full skein and a half one for a part, in one row: those that
 * don't fit are left out. Decoration: the amount is written beside them.
 */
function SkeinDots({ skeins, color }: { skeins: number; color: string }) {
  const { full, half } = skeinDots(skeins);
  if (!full && !half) return null;
  // The design's own size; it has no token.
  const dot = "size-3.5 rounded-pill";
  return (
    <div
      aria-hidden
      data-slot="skein-dots"
      className="flex h-3.5 flex-wrap gap-1.5 overflow-hidden"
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
