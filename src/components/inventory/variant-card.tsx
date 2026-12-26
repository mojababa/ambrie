import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { cardStyle, itemLinkStyle } from "@/components/ui/styles";
import { skeinDots, skeinTotals } from "@/lib/materials";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";
import type { CategoryField } from "@/server/inventory/categories";

import { FieldLabels } from "./field-values";
import { LowStockBadge } from "./low-stock-badge";
import { Swatch } from "./swatch";
import { VariantPicture } from "./variant-picture";

/**
 * A variant in the inventory's grid: its picture, names, details, how much
 * of it there is and whether that is spoken for. The whole card opens its
 * page, through the one link on its name.
 */
export function VariantCard({
  variant,
  fields,
}: {
  variant: BrowsedVariant;
  /** Its category's. */
  fields: CategoryField[];
}) {
  const t = useTranslations("Inventory");
  const { item, category } = variant;
  const nameId = `variant-${variant.id}`;
  const itemNameId = `${nameId}-item`;
  const archived = variant.archived || item.archived || category.archived;

  return (
    <li
      className={cn(
        cardStyle,
        "relative flex min-w-0 flex-col overflow-hidden transition-colors duration-motion-fast ease-settle hover:border-border-strong",
      )}
    >
      <VariantPicture
        color={variant.color}
        placeholder={category.placeholder}
        className="border-b"
      />
      <div className="flex flex-1 flex-col gap-space-3 p-space-4">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-space-2">
            <h2 className="min-w-0 text-title-sm">
              <Link
                href={`/inventory/variants/${variant.id}`}
                // The names of one yarn's colours say little on their own.
                aria-labelledby={
                  item.hasVariations ? `${nameId} ${itemNameId}` : undefined
                }
                className={cn(itemLinkStyle, "after:absolute after:inset-0")}
              >
                <span id={nameId}>
                  {item.hasVariations
                    ? variant.name || t("unnamed")
                    : item.name}
                </span>
              </Link>
            </h2>
            {/* The design system's own spacing, tighter than an eyebrow's. */}
            <span className="max-w-1/2 text-right text-eyebrow tracking-[0.8px] break-words text-ink-muted uppercase">
              {category.name}
            </span>
          </div>
          {item.hasVariations && (
            <p
              id={itemNameId}
              className="text-small break-words text-ink-muted"
            >
              {item.name}
            </p>
          )}
          {archived && (
            <p className="text-small text-ink-muted">{t("archived")}</p>
          )}
        </div>
        <FieldLabels fields={fields} values={variant.fieldValues} />
        <Amount variant={variant} />
        <div className="mt-auto border-t pt-space-3 text-small">
          <Status variant={variant} />
        </div>
      </div>
    </li>
  );
}

/** How much is on hand, for skeins also in grams, metres and dots. */
function Amount({
  variant: { onHand, color, item },
}: {
  variant: BrowsedVariant;
}) {
  const t = useTranslations("Inventory");
  const { grams, meters } = skeinTotals(onHand, item);
  const totals =
    grams !== null && meters !== null
      ? t("skeinTotals.both", { grams, meters })
      : grams !== null
        ? t("skeinTotals.grams", { grams })
        : meters !== null && t("skeinTotals.meters", { meters });
  return (
    <div className="flex flex-col gap-space-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-space-3 gap-y-space-1">
        <span className="font-semibold">
          {t(`units.${item.unit}`, { count: onHand })}
        </span>
        {totals && (
          <span className="text-caption text-ink-muted">{totals}</span>
        )}
      </div>
      {item.unit === "skein" && <SkeinDots skeins={onHand} color={color} />}
    </div>
  );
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

/** Whether the variant can be used: the first of these that applies. */
function Status({ variant }: { variant: BrowsedVariant }) {
  const t = useTranslations("Inventory");
  const { lowStock, reservations, onHand } = variant;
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
