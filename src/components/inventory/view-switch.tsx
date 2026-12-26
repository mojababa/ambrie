"use client";

import { LayoutGrid, List, Palette, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useSyncExternalStore } from "react";

import {
  inventoryViews,
  toInventoryView,
  type InventoryView,
} from "@/lib/inventory-view";
import { cn } from "@/lib/utils";

import { applyViewPreference, viewPreference } from "./view-preference";

const icons: Record<InventoryView, LucideIcon> = {
  cards: LayoutGrid,
  list: List,
  swatches: Palette,
};

/**
 * Filled in by the view on <html>, not by `aria-pressed`, which the server
 * renders as Cards: so it is right from the first frame, like the list.
 */
const onStyles: Record<InventoryView, string> = {
  cards: "view-cards:bg-lavender view-cards:text-on-accent",
  list: "view-list:bg-lavender view-list:text-on-accent",
  swatches: "view-swatches:bg-lavender view-swatches:text-on-accent",
};

/** Picks Cards, List or Swatches. Saved on this device only, like the theme. */
export function ViewSwitch() {
  const t = useTranslations("Inventory.views");
  const view = useSyncExternalStore(
    viewPreference.subscribe,
    viewPreference.stored,
    () => toInventoryView(null),
  );
  // For a choice made here or in another tab. In development it also puts
  // back what React's remount takes off <html>.
  useLayoutEffect(applyViewPreference, [view]);

  return (
    <div role="group" aria-label={t("label")} className="flex gap-0.5">
      {inventoryViews.map((option) => {
        const Icon = icons[option];
        return (
          <button
            key={option}
            type="button"
            aria-pressed={option === view}
            onClick={() => viewPreference.choose(option)}
            className={cn(
              "flex min-h-control cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-caption font-medium text-ink-muted transition-colors duration-motion-fast ease-settle hover:text-ink",
              onStyles[option],
            )}
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            {t(option)}
          </button>
        );
      })}
    </div>
  );
}
