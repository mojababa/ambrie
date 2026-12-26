import { quantityDigits } from "./units";

// Stock is stored as a decimal number of skeins. Makers weigh what's left of
// one, so with known grams per skein an amount is shown, and counted, as
// full skeins and the grams of a part one. All conversions between the two
// are here.

/** An amount as full skeins and the grams of a part one: 1 skein and 64 g. */
export type SkeinParts = { skeins: number; grams: number };

/** To whole `1 / scale`s, half ones up, without float noise deciding. */
function roundTo(scale: number, value: number): number {
  const exact = Math.round(value * scale * 1e6) / 1e6;
  return Math.round(exact) / scale;
}

/**
 * `amount` skeins as they are shown, to the whole gram; a rest that rounds
 * up to a full skein is one. Null for what shows as a plain number instead:
 * a negative amount, one so small that it would show as nothing, and any
 * without known grams per skein.
 */
export function toSkeinParts(
  amount: number,
  gramsPerSkein: number | null,
): SkeinParts | null {
  if (gramsPerSkein === null || amount < 0) return null;
  const skeins = Math.floor(amount);
  const grams = roundTo(1, (amount - skeins) * gramsPerSkein);
  if (grams > 0 && grams >= gramsPerSkein) {
    return { skeins: skeins + 1, grams: 0 };
  }
  if (amount > 0 && !skeins && !grams) return null;
  return { skeins, grams };
}

/**
 * Full skeins and grams as skeins, to the counted decimals. The grams may
 * come to more than one skein; both are negative for an amount taken off.
 */
export function fromSkeinParts(
  { skeins, grams }: SkeinParts,
  gramsPerSkein: number,
): number {
  return roundTo(10 ** quantityDigits, skeins + grams / gramsPerSkein);
}

/**
 * Whether two amounts of skeins are shown the same, so that counting what
 * is shown changes nothing, however it was rounded.
 */
export function looksTheSame(
  a: number,
  b: number,
  gramsPerSkein: number,
): boolean {
  if (a === b) return true;
  const [one, other] = [a, b].map((each) => toSkeinParts(each, gramsPerSkein));
  return (
    one !== null &&
    other !== null &&
    one.skeins === other.skeins &&
    one.grams === other.grams
  );
}
