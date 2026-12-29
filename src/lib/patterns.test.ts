import { describe, expect, test } from "vitest";

import { isWritten } from "./patterns";

describe("isWritten", () => {
  const blank = { gauge: "", abbreviations: "", finishing: "" };

  test("a pattern with nothing to follow isn't written", () => {
    expect(isWritten(blank, [], [])).toBe(false);
  });

  test("a part without rows isn't something to follow", () => {
    expect(isWritten(blank, [], [{ rows: [] }])).toBe(false);
  });

  test.each([
    ["a requirement", blank, [{}], []],
    ["gauge", { ...blank, gauge: "22 sc = 10 cm" }, [], []],
    ["own abbreviations", { ...blank, abbreviations: "bob" }, [], []],
    ["finishing", { ...blank, finishing: "Weave in." }, [], []],
    ["a row", blank, [], [{ rows: [] }, { rows: [{}] }]],
  ])("%s alone is enough", (_, pattern, slots, parts) => {
    expect(isWritten(pattern, slots, parts)).toBe(true);
  });
});
