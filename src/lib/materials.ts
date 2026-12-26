import { quantityDigits, type ItemUnit } from "./units";

/** What a pattern's material slot asks for one piece, e.g. 100 grams. */
export type SlotAmount = { quantity: number; unit: ItemUnit };

/** How an inventory item is counted, and its skein size if it has one. */
export type ItemMeasure = {
  unit: ItemUnit;
  gramsPerSkein: number | null;
  metersPerSkein: number | null;
};

/**
 * How much of an item counted as `item` covers what `slot` asks for: the
 * same amount in the same unit, or grams and meters as skeins by the
 * item's skein size (rounded up to whole thousandths of a skein, so it
 * covers it). Null when the units don't relate.
 */
export function plannedQuantity(
  slot: SlotAmount,
  item: ItemMeasure,
): number | null {
  if (slot.unit === item.unit) return slot.quantity;
  if (item.unit !== "skein") return null;
  const perSkein =
    slot.unit === "gram"
      ? item.gramsPerSkein
      : slot.unit === "meter"
        ? item.metersPerSkein
        : null;
  if (!perSkein) return null;
  const scale = 10 ** quantityDigits;
  // Rounded first, so float noise (0.1 + 0.2) doesn't round up a whole step.
  const exact = Math.round((slot.quantity / perSkein) * scale * 1e6) / 1e6;
  return Math.ceil(exact) / scale;
}

/**
 * What `skeins` of an item weigh and measure by its skein size, to the
 * whole gram and meter; null for what its size doesn't say.
 */
export function skeinTotals(
  skeins: number,
  { unit, gramsPerSkein, metersPerSkein }: ItemMeasure,
): { grams: number | null; meters: number | null } {
  const total = (perSkein: number | null) =>
    unit === "skein" && perSkein !== null
      ? Math.round(skeins * perSkein)
      : null;
  return { grams: total(gramsPerSkein), meters: total(metersPerSkein) };
}

/** The dots that draw `skeins`: one per full skein, and half for a part. */
export function skeinDots(skeins: number): { full: number; half: boolean } {
  if (skeins <= 0) return { full: 0, half: false };
  return { full: Math.floor(skeins), half: skeins % 1 !== 0 };
}

/**
 * The one of a material's active `variants` that needs a name before it gets
 * another beside it: its only one, when that has none.
 */
export function variantToName<V extends { name: string }>(
  variants: V[],
): V | undefined {
  return variants.length === 1 && !variants[0].name ? variants[0] : undefined;
}

/**
 * Whether two names of materials, or of a material's variants, are the same
 * to a maker: ignoring case and the spaces around them.
 */
export function sameName(a: string, b: string): boolean {
  const key = (name: string) => name.trim().normalize().toLowerCase();
  return key(a) === key(b);
}
