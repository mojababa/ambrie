import Link from "next/link";
import { useTranslations } from "next-intl";

import { cardStyle, itemLinkStyle } from "@/components/ui/styles";
import type { ItemUnit } from "@/lib/units";
import { cn } from "@/lib/utils";
import type { BrowsedItem } from "@/server/inventory/browse";
import type { CategoryField } from "@/server/inventory/categories";
import { firstVariant, type Variant } from "@/server/inventory/items";

import { FieldValues } from "./field-values";
import { LowStockBadge } from "./low-stock-badge";
import { ReservedAndAvailable } from "./stock-levels";
import { Swatch } from "./swatch";

/**
 * A material in the inventory's grid, the design system's MaterialCard: its
 * name, category, details and how much of it there is. With variations,
 * those that match the filters are listed beneath, each with its own; there
 * is no total, as it would leave out those that don't match.
 */
export function MaterialCard({
  item,
  fields,
}: {
  item: BrowsedItem;
  /** Its category's. */
  fields: CategoryField[];
}) {
  const t = useTranslations("Inventory");
  // Where its name leads: a material has no page of its own.
  const first = firstVariant(item);
  // An item without variations shows its details as its own.
  const simple = !item.hasVariations;

  return (
    <li
      className={cn(cardStyle, "flex min-w-0 flex-col gap-space-3 p-space-4")}
    >
      {/* 72px is the design system's own; it has no token. */}
      {simple && (
        <Swatch color={first.color} className="h-[72px] w-full rounded-lg" />
      )}
      <div className="flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-space-2">
          <Link
            href={`/inventory/variants/${first.id}`}
            className={cn(itemLinkStyle, "min-w-0 font-heading text-title-sm")}
          >
            {item.name}
          </Link>
          {/* The design system's own spacing, tighter than an eyebrow's. */}
          <span className="max-w-1/2 text-right text-eyebrow tracking-[0.8px] break-words text-ink-muted uppercase">
            {item.category.name}
          </span>
        </div>
        {simple && <FieldValues fields={fields} values={first.fieldValues} />}
        {(item.archived || item.category.archived) && <Archived />}
      </div>
      {simple ? (
        <Quantity variant={first} unit={item.unit} />
      ) : (
        <ul className="flex flex-col divide-y border-t">
          {item.variants.map((variant) => (
            <li
              key={variant.id}
              className="flex flex-col gap-0.5 py-space-3 last:pb-0"
            >
              <span className="flex items-center gap-space-2 font-medium">
                <Swatch color={variant.color} />
                <Link
                  href={`/inventory/variants/${variant.id}`}
                  className={cn(itemLinkStyle, "min-w-0")}
                >
                  {variant.name || t("unnamed")}
                </Link>
              </span>
              <FieldValues fields={fields} values={variant.fieldValues} />
              {variant.archived && <Archived />}
              <Quantity variant={variant} unit={item.unit} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Archived() {
  const t = useTranslations("Inventory");
  return <span className="text-small text-ink-muted">{t("archived")}</span>;
}

/** How much there is on hand, whether that's low, and what is reserved. */
function Quantity({ variant, unit }: { variant: Variant; unit: ItemUnit }) {
  const t = useTranslations("Inventory");
  return (
    <div className="flex flex-col gap-0.5 text-small">
      <div className="flex flex-wrap items-center justify-between gap-x-space-2 gap-y-space-1">
        <span className="font-semibold">
          {t(`units.${unit}`, { count: variant.onHand })}
        </span>
        {variant.lowStock && <LowStockBadge />}
      </div>
      {variant.reserved > 0 && (
        <span className="text-ink-muted">
          <ReservedAndAvailable stock={variant} unit={unit} />
        </span>
      )}
    </div>
  );
}
