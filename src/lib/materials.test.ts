import { describe, expect, test } from "vitest";

import {
  plannedQuantity,
  skeinDots,
  skeinTotals,
  type ItemMeasure,
} from "./materials";

const skeins: ItemMeasure = {
  unit: "skein",
  gramsPerSkein: 50,
  metersPerSkein: 120,
};

describe("the quantity planned for a material slot", () => {
  test("is the slot's when the item is counted the same way", () => {
    expect(
      plannedQuantity(
        { quantity: 2, unit: "piece" },
        { unit: "piece", gramsPerSkein: null, metersPerSkein: null },
      ),
    ).toBe(2);
  });

  test("relates grams and meters to skeins by the item's skein size", () => {
    expect(plannedQuantity({ quantity: 100, unit: "gram" }, skeins)).toBe(2);
    expect(plannedQuantity({ quantity: 60, unit: "meter" }, skeins)).toBe(0.5);
  });

  test("rounds a part of a skein up to the counted decimals", () => {
    // 100 / 30 = 3.3333…: 3.334 skeins cover it, 3.333 don't.
    expect(
      plannedQuantity(
        { quantity: 100, unit: "gram" },
        { ...skeins, gramsPerSkein: 30 },
      ),
    ).toBe(3.334);
  });

  test("is unknown when the units don't relate", () => {
    expect(
      plannedQuantity(
        { quantity: 100, unit: "gram" },
        { ...skeins, gramsPerSkein: null },
      ),
    ).toBeNull();
    expect(
      plannedQuantity(
        { quantity: 2, unit: "skein" },
        {
          unit: "gram",
          gramsPerSkein: null,
          metersPerSkein: null,
        },
      ),
    ).toBeNull();
    expect(
      plannedQuantity(
        { quantity: 3, unit: "piece" },
        { unit: "meter", gramsPerSkein: null, metersPerSkein: null },
      ),
    ).toBeNull();
  });
});

describe("what an amount of skeins comes to", () => {
  test("is its grams and meters by the skein size, to the whole one", () => {
    expect(skeinTotals(2.5, skeins)).toEqual({ grams: 125, meters: 300 });
    // 1.333 skeins of 50 g are 66.65 g, of 137.5 m 183.2875 m.
    expect(skeinTotals(1.333, { ...skeins, metersPerSkein: 137.5 })).toEqual({
      grams: 67,
      meters: 183,
    });
  });

  test("leaves out what the skein size doesn't say", () => {
    expect(skeinTotals(2, { ...skeins, metersPerSkein: null })).toEqual({
      grams: 100,
      meters: null,
    });
  });

  test("is unknown for what isn't counted in skeins", () => {
    expect(skeinTotals(2, { ...skeins, unit: "piece" })).toEqual({
      grams: null,
      meters: null,
    });
  });
});

describe("the dots for an amount of skeins", () => {
  test("are one per full skein and a half one for a part", () => {
    expect(skeinDots(3)).toEqual({ full: 3, half: false });
    expect(skeinDots(2.125)).toEqual({ full: 2, half: true });
    expect(skeinDots(0.5)).toEqual({ full: 0, half: true });
  });

  test("are none with nothing on hand, or less", () => {
    expect(skeinDots(0)).toEqual({ full: 0, half: false });
    expect(skeinDots(-1.5)).toEqual({ full: 0, half: false });
  });
});
