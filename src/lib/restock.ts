import type { Locale } from "@/i18n/config";
import type { CategoryField } from "@/server/inventory/categories";

import { editableNumber } from "./money";
import { parseQuantity } from "./typed-numbers";
import { quantityDigits, type ItemUnit } from "./units";

// Restocking many variants at once: what is typed on their rows.

/**
 * Whether something was entered to add to a variant: not when it's blank or
 * 0, but also when it can't be read as an amount, which is then refused.
 */
export function hasAmount(typed: string, typedIn?: Locale): boolean {
  return typed.trim() !== "" && Number(parseQuantity(typed, typedIn)) !== 0;
}

/** The amount typed, or 0 for what isn't one. */
function amountOf(typed: string, locale: Locale): number {
  return Number(parseQuantity(typed, locale) ?? 0);
}

/** Exact to the counted decimals, so 0.1 + 0.2 isn't 0.30000000000000004. */
function rounded(quantity: number): number {
  const scale = 10 ** quantityDigits;
  return Math.round(quantity * scale) / scale;
}

/**
 * What's typed after one more (or fewer) of it: blank instead of 0. What
 * can't be read as an amount stays, to be refused rather than lost.
 */
export function stepAmount(typed: string, by: 1 | -1, locale: Locale): string {
  if (typed.trim() && parseQuantity(typed, locale) === undefined) return typed;
  const stepped = rounded(amountOf(typed, locale) + by);
  return stepped > 0
    ? editableNumber(stepped, locale, { max: quantityDigits })
    : "";
}

/**
 * Whether a variant has `search` in its name, its item's or one of its field
 * values, as `browseInventory` finds it: ignoring case, and with a number's
 * decimal mark either way.
 */
export function matchesSearch(
  variant: {
    name: string;
    item: { name: string };
    fieldValues: Record<string, string>;
  },
  fields: CategoryField[],
  search: string,
): boolean {
  const key = (text: string) => text.normalize().toLowerCase();
  const wanted = key(search.trim());
  return (
    key(variant.name).includes(wanted) ||
    key(variant.item.name).includes(wanted) ||
    fields.some(({ id, kind }) =>
      key(variant.fieldValues[id] ?? "").includes(
        kind === "number" ? wanted.replace(",", ".") : wanted,
      ),
    )
  );
}

/**
 * What rows add up to: how many skeins, and how many materials counted in
 * anything else, whose amounts don't add up.
 */
export function sumUp(
  rows: { itemId: string; unit: ItemUnit; quantity: string }[],
  locale: Locale,
): { skeins: number; others: number } {
  let skeins = 0;
  const others = new Set<string>();
  for (const { itemId, unit, quantity } of rows) {
    const amount = Math.max(0, amountOf(quantity, locale));
    if (unit === "skein") skeins += amount;
    else if (amount > 0) others.add(itemId);
  }
  return { skeins: rounded(skeins), others: others.size };
}
