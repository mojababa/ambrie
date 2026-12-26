import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { itemLinkStyle } from "@/components/ui/styles";
import { skeinTotals } from "@/lib/materials";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";

import { LowStockBadge } from "./low-stock-badge";

// What a variant's card, row and tile have in common.

/**
 * A variant's name, or its item's when it has no variations, leading to its
 * page. The link covers the nearest positioned element around it.
 */
export function VariantLink({
  variant: { id, name, item },
  itemNameId,
  className,
}: {
  variant: BrowsedVariant;
  /** Of the item's name, shown beside it when the item has variations. */
  itemNameId: string;
  className?: string;
}) {
  const t = useTranslations("Inventory");
  const nameId = useId();
  return (
    <Link
      href={`/inventory/variants/${id}`}
      // The names of one yarn's colours say little on their own.
      aria-labelledby={
        item.hasVariations ? `${nameId} ${itemNameId}` : undefined
      }
      className={cn(itemLinkStyle, "after:absolute after:inset-0", className)}
    >
      <span id={nameId}>
        {item.hasVariations ? name || t("unnamed") : item.name}
      </span>
    </Link>
  );
}

/** What goes under a variant's name: its item's, and whether it's archived. */
export function VariantSubtitle({
  variant: { archived, item, category },
  itemNameId,
  className,
}: {
  variant: BrowsedVariant;
  itemNameId: string;
  className?: string;
}) {
  const t = useTranslations("Inventory");
  const style = cn("text-small break-words text-ink-muted", className);
  return (
    <>
      {item.hasVariations && (
        <p id={itemNameId} className={style}>
          {item.name}
        </p>
      )}
      {(archived || item.archived || category.archived) && (
        <p className={style}>{t("archived")}</p>
      )}
    </>
  );
}

/** How much is on hand: "2 skeins". */
export function OnHand({
  variant: { onHand, item },
}: {
  variant: BrowsedVariant;
}) {
  const t = useTranslations("Inventory");
  return t(`units.${item.unit}`, { count: onHand });
}

/** What's on hand of a skein's grams and metres, when they are known. */
export function SkeinTotals({
  variant: { onHand, item },
}: {
  variant: BrowsedVariant;
}) {
  const t = useTranslations("Inventory");
  const { grams, meters } = skeinTotals(onHand, item);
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

/** Whether the variant can be used: the first of these that applies. */
export function VariantStatus({
  variant: { lowStock, reservations, onHand },
}: {
  variant: BrowsedVariant;
}) {
  const t = useTranslations("Inventory");
  if (lowStock) return <LowStockBadge />;
  if (reservations.length) {
    return (
      <span className="flex items-center gap-1.5 font-medium text-pink-deep">
        <SquareArrowOutUpRight aria-hidden className="size-3.5 shrink-0" />
        <span className="min-w-0 break-words">
          {t("reservedFor", {
            project: reservations[0].projectName,
            more: reservations.length - 1,
          })}
        </span>
      </span>
    );
  }
  return (
    <span className="text-ink-muted">
      {onHand > 0 ? t("freeToUse") : t("noneLeft")}
    </span>
  );
}
