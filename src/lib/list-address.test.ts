import { describe, expect, test } from "vitest";

import { isNarrowed, wholeListHref } from "./list-address";

type Search = { q: string; view: string; archived: boolean };

/** A list with two views, and one filter. */
const address = (current: Partial<Search>) => ({
  current: { q: "", view: "", archived: false, ...current },
  noFilters: { archived: false },
  hrefOf: ({ q, view, archived }: Search) => {
    const params = new URLSearchParams();
    if (view) params.set("view", view);
    if (q) params.set("q", q);
    if (archived) params.set("archived", "1");
    return `/list?${params}`;
  },
});

describe("a list's address", () => {
  test("is narrowed by its search and by its filters", () => {
    expect(isNarrowed(address({}))).toBe(false);
    expect(isNarrowed(address({ q: "moss" }))).toBe(true);
    expect(isNarrowed(address({ archived: true }))).toBe(true);
  });

  test("isn't narrowed by what the filters leave out, which stays", () => {
    expect(isNarrowed(address({ view: "making" }))).toBe(false);
    expect(
      wholeListHref(address({ view: "making", q: "moss", archived: true })),
    ).toBe("/list?view=making");
  });
});
