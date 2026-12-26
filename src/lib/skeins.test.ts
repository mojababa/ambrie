import { describe, expect, test } from "vitest";

import { fromSkeinParts, looksTheSame, toSkeinParts } from "./skeins";

describe("skeins as full skeins and grams", () => {
  test.for([
    ["a skein and a part", 1.64, 100, { skeins: 1, grams: 64 }],
    ["full skeins", 3, 100, { skeins: 3, grams: 0 }],
    ["less than a skein", 0.5, 50, { skeins: 0, grams: 25 }],
    ["none", 0, 50, { skeins: 0, grams: 0 }],
    // 0.333 of 50 g is 16.65 g, 0.001 of it 0.05 g.
    ["a part rounded up to the gram", 1.333, 50, { skeins: 1, grams: 17 }],
    ["a part rounded down to nothing", 2.001, 50, { skeins: 2, grams: 0 }],
    // 0.145 * 100 is 14.499999999999998 in floating point.
    ["a half gram, whatever the noise", 0.145, 100, { skeins: 0, grams: 15 }],
    ["a remainder rounded up to a skein", 1.999, 50, { skeins: 2, grams: 0 }],
    // 0.999 of 49.6 g is 49.55 g: 50 g would be more than a skein.
    ["the same by an uneven size", 0.999, 49.6, { skeins: 1, grams: 0 }],
  ] as const)("are %s", ([, amount, gramsPerSkein, parts]) => {
    expect(toSkeinParts(amount, gramsPerSkein)).toEqual(parts);
  });

  test("are none for a negative amount", () => {
    expect(toSkeinParts(-1.5, 50)).toBeNull();
    expect(toSkeinParts(-0.001, 50)).toBeNull();
  });

  test("are none for so little that they'd say there is nothing", () => {
    // 0.2 g.
    expect(toSkeinParts(0.004, 50)).toBeNull();
  });
});

describe("full skeins and grams as skeins", () => {
  test.for([
    ["a skein and a part", { skeins: 1, grams: 64 }, 100, 1.64],
    ["full skeins", { skeins: 3, grams: 0 }, 100, 3],
    ["only grams", { skeins: 0, grams: 25 }, 50, 0.5],
    ["more grams than one skein", { skeins: 1, grams: 125 }, 50, 3.5],
    // 100 / 30 = 3.3333…
    ["three decimals", { skeins: 0, grams: 100 }, 30, 3.333],
    ["three decimals, rounded up", { skeins: 1, grams: 20 }, 30, 1.667],
    ["an amount taken off", { skeins: -1, grams: -25 }, 50, -1.5],
  ] as const)("are %s", ([, parts, gramsPerSkein, skeins]) => {
    expect(fromSkeinParts(parts, gramsPerSkein)).toBe(skeins);
  });
});

describe("whether two amounts look the same", () => {
  test("they do when only the rounding parts them", () => {
    // 66.65 g and 67 g: both "1 skein + 17 g".
    expect(looksTheSame(1.333, 1.34, 50)).toBe(true);
    expect(looksTheSame(1.999, 2, 50)).toBe(true);
  });

  test("they don't when a gram or more does", () => {
    expect(looksTheSame(1.32, 1.34, 50)).toBe(false);
    expect(looksTheSame(1, 2, 50)).toBe(false);
  });

  test("nothing doesn't look like the little that's left", () => {
    expect(looksTheSame(0.004, 0, 50)).toBe(false);
  });

  test("negative amounts are as they're written", () => {
    expect(looksTheSame(-1.333, -1.34, 50)).toBe(false);
    expect(looksTheSame(-1.5, -1.5, 50)).toBe(true);
  });

  test("counting what is shown looks the same, by any skein size", () => {
    for (const gramsPerSkein of [25, 49.6, 50, 62.5, 100, 999, 1000, 2500]) {
      for (let thousandths = 0; thousandths <= 3000; thousandths += 1) {
        const onHand = thousandths / 1000;
        const shown = toSkeinParts(onHand, gramsPerSkein);
        if (!shown) continue;
        const counted = fromSkeinParts(shown, gramsPerSkein);
        if (looksTheSame(counted, onHand, gramsPerSkein)) continue;
        expect.fail(`${onHand} of ${gramsPerSkein} g, counted as ${counted}`);
      }
    }
  });
});
