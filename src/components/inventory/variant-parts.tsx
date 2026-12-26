import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { supplyName } from "@/components/projects/supply-name";
import { itemLinkStyle } from "@/components/ui/styles";
import { skeinTotals } from "@/lib/materials";
import { toSkeinParts } from "@/lib/skeins";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";

import { LowStockBadge } from "./low-stock-badge";
import { useAmount } from "./use-amount";

// What a variant's card, row and tile have in common.

/** What a variant goes by: its name, or its item's without variations. */
export function VariantName({
  variant: { name, item },
}: {
  variant: BrowsedVariant;
}) {
  const t = useTranslations("Inventory");
  return item.hasVariations ? name || t("unnamed") : item.name;
}

/** What a variant goes by where its item isn't named beside it. */
export function useFullName({
  name,
  item,
}: {
  name: string;
  item: Pick<BrowsedVariant["item"], "name" | "hasVariations">;
}) {
  const t = useTranslations("Inventory");
  return supplyName({
    itemName: item.name,
    name: item.hasVariations ? name || t("unnamed") : "",
  });
}

/**
 * A variant's name, or its item's when it has no variations, leading to its
 * page. The link covers the nearest positioned element around it.
 */
export function VariantLink({
  variant,
  itemNameId,
  className,
}: {
  variant: BrowsedVariant;
  /** Of the item's name, shown beside it when the item has variations. */
  itemNameId: string;
  className?: string;
}) {
  const nameId = useId();
  return (
    <Link
      href={`/inventory/variants/${variant.id}`}
      // The names of one yarn's colours say little on their own.
      aria-labelledby={
        variant.item.hasVariations ? `${nameId} ${itemNameId}` : undefined
      }
      className={cn(itemLinkStyle, "after:absolute after:inset-0", className)}
    >
      <span id={nameId}>
        <VariantName variant={variant} />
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

/** How much is on hand: "2 skeins", or "1 skein + 64 g". */
export function OnHand({
  variant: { onHand, item },
}: {
  variant: BrowsedVariant;
}) {
  const amount = useAmount();
  return amount(onHand, item);
}

/**
 * What's on hand of a skein's grams and metres, when they are known. Less
 * than a skein is already written in grams, which aren't repeated.
 */
export function SkeinTotals({
  variant: { onHand, item },
}: {
  variant: BrowsedVariant;
}) {
  const t = useTranslations("Inventory");
  const { grams: total, meters } = skeinTotals(onHand, item);
  const parts =
    item.gramsPerSkein === null
      ? null
      : toSkeinParts(onHand, item.gramsPerSkein);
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
