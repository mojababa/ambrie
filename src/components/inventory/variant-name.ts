import { supplyName } from "@/components/projects/supply-name";
import { sameName } from "@/lib/materials";
import type { BrowsedVariant } from "@/server/inventory/browse";

/** What names a variant. */
export type NamedVariant = {
  name: string;
  item: Pick<BrowsedVariant["item"], "name" | "hasVariations">;
};

// `unnamed` is what a variant without a name is called beside others.

/** What a variant goes by: its name, or its item's without variations. */
export function shortName(
  { name, item }: NamedVariant,
  unnamed: string,
): string {
  return item.hasVariations ? name || unnamed : item.name;
}

/** What a variant goes by where its item isn't named beside it. */
export function fullName(variant: NamedVariant, unnamed: string): string {
  return supplyName({
    itemName: variant.item.name,
    name: variant.item.hasVariations ? shortName(variant, unnamed) : "",
  });
}

/** What's running low, as the banner says it. */
export type LowStockNames = {
  /** The first few by name. */
  names: string[];
  /** How many more there are. */
  more: number;
};

/** How many are named before the rest are counted. */
const maxNames = 3;

/**
 * The names of those of `variants`, all the active ones, running low. The
 * item is named too where the variant has no name, or another goes by the
 * same.
 */
export function lowStockNames(
  variants: (NamedVariant & { lowStock: boolean })[],
  unnamed: string,
): LowStockNames {
  const low = variants.filter(({ lowStock }) => lowStock);
  const named = low.slice(0, maxNames);
  const isClear = (variant: NamedVariant) =>
    (variant.name || !variant.item.hasVariations) &&
    !variants.some(
      (other) =>
        other !== variant &&
        sameName(shortName(other, unnamed), shortName(variant, unnamed)),
    );
  return {
    names: named.map((variant) =>
      (isClear(variant) ? shortName : fullName)(variant, unnamed),
    ),
    more: low.length - named.length,
  };
}
