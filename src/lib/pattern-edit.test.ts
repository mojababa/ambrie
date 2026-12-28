import { describe, expect, test } from "vitest";

import { openPart, parsePatternEdit, patternEditHref } from "./pattern-edit";

const parse = (query: string) => parsePatternEdit(new URLSearchParams(query));

describe("the edit page's address", () => {
  test("opens on Parts, on no part in particular", () => {
    expect(parse("")).toEqual({ section: "parts", part: null });
  });

  test("names the section and the part", () => {
    expect(parse("section=calls-for&part=ear")).toEqual({
      section: "calls-for",
      part: "ear",
    });
  });

  test("opens on Parts when it names no section there is", () => {
    expect(parse("section=stages&part=").section).toBe("parts");
    expect(parse("section=stages&part=").part).toBeNull();
  });

  test("is read back as it was written, plain without a choice", () => {
    expect(patternEditHref("p1", { section: "parts", part: null })).toBe(
      "/patterns/p1/edit",
    );
    for (const place of [
      { section: "calls-for", part: null },
      { section: "calls-for", part: "ear" },
      { section: "parts", part: "ear" },
    ] as const) {
      const [, query] = patternEditHref("p1", place).split("?");
      expect(parse(query)).toEqual(place);
    }
  });
});

describe("the open part", () => {
  const [head, ear, body] = ["head", "ear", "body"].map((id) => ({ id }));

  test("is the first, unless one is asked for", () => {
    expect(openPart([head, ear], null)).toBe(head);
    expect(openPart([head, ear], "ear")).toBe(ear);
    expect(openPart([], null)).toBeUndefined();
    expect(openPart([], "ear")).toBeUndefined();
  });

  test("is the first when the one asked for was never there", () => {
    expect(openPart([head, ear], "tail")).toBe(head);
  });

  test("once deleted, is the one that took its place, or the last", () => {
    expect(openPart([head, body], "ear", { id: "ear", index: 1 })).toBe(body);
    expect(openPart([head, ear], "body", { id: "body", index: 2 })).toBe(ear);
    expect(openPart([], "body", { id: "body", index: 0 })).toBeUndefined();
  });

  test("stays when the one asked for is gone but it isn't", () => {
    expect(openPart([head, body], "ear", { id: "body", index: 2 })).toBe(body);
  });
});
