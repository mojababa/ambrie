import { useId } from "react";

import { cardStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";
import type { CategoryField } from "@/server/inventory/categories";

import { FieldLabels } from "./field-values";
import { SkeinDots, SkeinTotals } from "./skein-amounts";
import {
  OnHand,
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
            <SkeinTotals skeins={onHand} measure={item} />
          </div>
          <SkeinDots skeins={onHand} measure={item} color={color} />
        </div>
        <div className="mt-auto border-t pt-space-3 text-small">
          <VariantStatus variant={variant} />
        </div>
      </div>
    </Card>
  );
}
