import { describe, expect, test } from "vitest";

import {
  parsePatternSearch,
  patternsHref,
  type PatternSearch,
} from "./pattern-search";

const everything: PatternSearch = {
  view: "ready",
  q: "",
  difficulties: [],
  contents: [],
  archived: false,
};

describe("the pattern list's address", () => {
  test("shows everything ready to make when it asks for nothing", () => {
    expect(parsePatternSearch({})).toEqual(everything);
  });

  test("still reads what was saved with one kind of content", () => {
    expect(
      parsePatternSearch({ q: "bunny", content: "pdf", archived: "1" }),
    ).toEqual({ ...everything, q: "bunny", contents: ["pdf"], archived: true });
  });

  test("holds the view, the search and every tick", () => {
    const search: PatternSearch = {
      view: "making",
      q: "bunny ",
      difficulties: ["easy", "beginner"],
      contents: ["link", "rows"],
      archived: true,
    };
    expect(patternsHref(search)).toBe(
      "/patterns?view=making&q=bunny+&difficulty=easy&difficulty=beginner&content=link&content=rows&archived=1",
    );
    expect(
      parsePatternSearch({
        view: "making",
        q: "bunny ",
        difficulty: ["easy", "beginner"],
        content: ["link", "rows"],
        archived: "1",
      }),
    ).toEqual(search);
  });

  test("passes over what it doesn't know, and repeats", () => {
    expect(
      parsePatternSearch({
        view: "archive",
        difficulty: ["advanced", "easy", "easy"],
        content: "video",
      }),
    ).toEqual({ ...everything, difficulties: ["easy"] });
  });
});
