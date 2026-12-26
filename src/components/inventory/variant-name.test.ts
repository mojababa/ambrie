import { describe, expect, test } from "vitest";

import { lowStockNames } from "./variant-name";

/** An active variant of the yarn `itemName`, or a material without any. */
const variant = (
  itemName: string,
  name: string | null,
  lowStock: boolean = true,
) => ({
  name: name ?? "",
  item: { name: itemName, hasVariations: name !== null },
  lowStock,
});

describe("lowStockNames", () => {
  test("names only what's running low", () => {
    expect(
      lowStockNames(
        [
          variant("Cotton DK", "Mint"),
          variant("Cotton DK", "Rose", false),
          variant("Soft fill", null),
        ],
        "Unnamed",
      ),
    ).toEqual({ names: ["Mint", "Soft fill"], more: 0 });
  });

  test("names up to three, and counts the rest", () => {
    const five = ["Mint", "Rose", "Rust", "Oak", "Snow"].map((name) =>
      variant("Cotton DK", name),
    );

    expect(lowStockNames(five.slice(0, 3), "Unnamed")).toEqual({
      names: ["Mint", "Rose", "Rust"],
      more: 0,
    });
    expect(lowStockNames(five, "Unnamed")).toEqual({
      names: ["Mint", "Rose", "Rust"],
      more: 2,
    });
  });

  test("adds the material's name where the variant's alone isn't clear", () => {
    // Two in Mint, though only one runs low, and one without a name.
    expect(
      lowStockNames(
        [
          variant("Baby Wool", "Mint", false),
          variant("Cotton DK", "mint"),
          variant("Cotton DK", "Rose"),
          variant("Soft merino", ""),
        ],
        "Unnamed",
      ),
    ).toEqual({
      names: ["Cotton DK – mint", "Rose", "Soft merino – Unnamed"],
      more: 0,
    });
  });
});
