import { ChevronRight } from "lucide-react";
import { useId } from "react";

import type { BrowsedVariant } from "@/server/inventory/browse";
import type { CategoryField } from "@/server/inventory/categories";

import { FieldLine } from "./field-values";
import { SkeinTotals } from "./skein-amounts";
import { Swatch } from "./swatch";
import {
  OnHand,
  VariantLink,
  VariantStatus,
  VariantSubtitle,
} from "./variant-parts";

/**
 * A variant in the inventory's list: its colour, names, details, amount and
 * status side by side, or on a phone in three lines. The whole row opens its
 * page.
 */
export function VariantRow({
  variant,
  fields,
}: {
  variant: BrowsedVariant;
  /** Its category's. */
  fields: CategoryField[];
}) {
  const itemNameId = useId();
  return (
    // The line on its right parts the two columns. The list cuts off the
    // lines at its own edges, where they'd double its border.
    <li className="@container relative -mb-px flex min-h-15 min-w-0 items-center gap-space-4 border-b px-space-4 py-2.5 shadow-[1px_0_0_var(--border)] transition-colors duration-motion-fast ease-settle hover:bg-surface-inner">
      <Swatch color={variant.color} className="size-7 rounded-pill" />
      {/* Side by side in any column of the list, which are at least 600px. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-space-4 gap-y-1 text-small @lg:flex-nowrap">
        <div className="flex min-w-0 basis-full flex-col @lg:flex-[3_1_0]">
          <VariantLink
            variant={variant}
            itemNameId={itemNameId}
            className="text-body font-semibold"
          />
          <VariantSubtitle
            variant={variant}
            itemNameId={itemNameId}
            className="text-caption"
          />
        </div>
        <div className="min-w-0 basis-full text-ink-secondary @max-lg:empty:hidden @lg:flex-[2_1_0]">
          <FieldLine fields={fields} values={variant.fieldValues} />
        </div>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-space-2 font-semibold @lg:flex-[2_1_0]">
          <OnHand variant={variant} />
          <SkeinTotals skeins={variant.onHand} measure={variant.item} />
        </div>
        <div className="min-w-0 @lg:flex-[2_1_0]">
          <VariantStatus variant={variant} />
        </div>
      </div>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
    </li>
  );
}
