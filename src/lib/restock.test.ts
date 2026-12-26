import { describe, expect, test } from "vitest";

import { hasAmount, matchesSearch, stepAmount, sumUp } from "./restock";

describe("hasAmount", () => {
  test.each(["", "  ", "0", "0.0", "0,00"])("%j is none", (typed) => {
    expect(hasAmount(typed, "en")).toBe(false);
  });

  test.each(["1", "0.5", "2,5", "-1", "a few"])("%j is one", (typed) => {
    expect(hasAmount(typed, "en")).toBe(true);
  });
});

describe("stepAmount", () => {
  test.each([
    ["", 1, "1"],
    ["1", 1, "2"],
    ["2", -1, "1"],
    ["1", -1, ""],
    ["", -1, ""],
    ["0.5", -1, ""],
    ["2.5", 1, "3.5"],
    ["0.1", 1, "1.1"],
    ["-3", 1, ""],
    ["a few", 1, "a few"],
    ["1,500", 1, "1,500"],
    ["1,500", -1, "1,500"],
    ["999", 1, "1000"],
  ] as const)("%j by %i is %j", (typed, by, stepped) => {
    expect(stepAmount(typed, by, "en")).toBe(stepped);
  });

  test("is written as the language writes numbers", () => {
    expect(stepAmount("2,5", 1, "sr-Latn")).toBe("3,5");
  });
});

describe("matchesSearch", () => {
  const fields = [
    { id: "fibre", name: "Fibre", kind: "text" as const },
    { id: "size", name: "Size in mm", kind: "number" as const },
  ];
  const mint = {
    name: "Mint",
    item: { name: "Alize Cotton Gold" },
    fieldValues: { fibre: "50% Wool", size: "3.5", removed: "Secret" },
  };

  test.each([
    "",
    "  ",
    "mint",
    "cotton g",
    " ALIZE ",
    "wool",
    "50%",
    "3.5",
    "3,5",
  ])("%j finds it", (search) => {
    expect(matchesSearch(mint, fields, search)).toBe(true);
  });

  test.each(["rose", "fibre", "5%w", "secret", "m_nt"])(
    "%j doesn't",
    (search) => {
      expect(matchesSearch(mint, fields, search)).toBe(false);
    },
  );
});

describe("sumUp", () => {
  test("adds up the skeins, and counts the other materials once each", () => {
    expect(
      sumUp(
        [
          { itemId: "cotton", unit: "skein", quantity: "2" },
          { itemId: "cotton", unit: "skein", quantity: "0.1" },
          { itemId: "wool", unit: "skein", quantity: "0.2" },
          { itemId: "stuffing", unit: "gram", quantity: "500" },
          { itemId: "buttons", unit: "piece", quantity: "4" },
          { itemId: "buttons", unit: "piece", quantity: "6" },
        ],
        "en",
      ),
    ).toEqual({ skeins: 2.3, others: 2 });
  });

  test("leaves out what isn't an amount above 0", () => {
    expect(
      sumUp(
        [
          { itemId: "cotton", unit: "skein", quantity: "" },
          { itemId: "cotton", unit: "skein", quantity: "a few" },
          { itemId: "stuffing", unit: "gram", quantity: "-5" },
          { itemId: "buttons", unit: "piece", quantity: "0" },
        ],
        "en",
      ),
    ).toEqual({ skeins: 0, others: 0 });
  });
});
