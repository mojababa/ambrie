import { useId } from "react";

import type { BrowsedVariant } from "@/server/inventory/browse";

import { LowStockBadge } from "./low-stock-badge";
import { Swatch } from "./swatch";
import { OnHand, VariantLink, VariantSubtitle } from "./variant-parts";

/**
 * A variant among the inventory's swatches: a square in its colour, always
 * the colour and never a photo, with its names and amount below. The whole
 * tile opens its page.
 */
export function VariantTile({ variant }: { variant: BrowsedVariant }) {
  const itemNameId = useId();
  return (
    <li className="group relative flex min-w-0 flex-col gap-0.5">
      <VariantLink
        variant={variant}
        itemNameId={itemNameId}
        className="text-small font-semibold"
      />
      <VariantSubtitle
        variant={variant}
        itemNameId={itemNameId}
        className="text-caption"
      />
      <p className="text-caption text-ink-muted">
        <OnHand variant={variant} />
      </p>
      {/* Shown first, but read last: what's running low comes after its name.
          The lift is the design's own; it has no token. */}
      <div className="relative order-first mb-1.5 transition-transform duration-motion-fast ease-settle motion-safe:group-hover:-translate-y-[3px]">
        <Swatch
          color={variant.color}
          className="aspect-square h-auto w-full rounded-card"
        />
        {variant.lowStock && (
          <span className="absolute bottom-space-2 left-space-2 flex">
            <LowStockBadge />
          </span>
        )}
      </div>
    </li>
  );
}
