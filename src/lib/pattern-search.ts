import * as listAddress from "./list-address";
import {
  isPatternContentType,
  isPatternDifficulty,
  patternViews,
  type PatternContentType,
  type PatternDifficulty,
  type PatternView,
} from "./patterns";

/** What the pattern list shows. The page's address holds it. */
export type PatternSearch = {
  /** `view` in the address: `defaultView` without one. */
  view: PatternView;
  /** `q`. */
  q: string;
  /** Those wanted, or none for any (`difficulty`, once for each). */
  difficulties: PatternDifficulty[];
  /** Kinds of content wanted, or none for any (`content`, once for each). */
  contents: PatternContentType[];
  /** Only what's archived (`archived=1`). */
  archived: boolean;
};

/** The view shown when the address names none. */
export const defaultView: PatternView = "ready";

/** Every filter, off. The view isn't one: it stays when they're cleared. */
export const noFilters: Omit<PatternSearch, "view" | "q"> = {
  difficulties: [],
  contents: [],
  archived: false,
};

/** Whether `search` asks for less than its whole view. */
export function isNarrowed(search: PatternSearch): boolean {
  return listAddress.isNarrowed({
    current: search,
    noFilters,
    hrefOf: patternsHref,
  });
}

/** Reads the view, search and filters from the address's parameters. */
export function parsePatternSearch(
  params: Record<string, string | string[] | undefined>,
): PatternSearch {
  const all = (name: string) => [...new Set([params[name] ?? []].flat())];
  const one = (name: string) => all(name).find((value) => value.trim()) ?? "";
  return {
    view: patternViews.find((known) => known === one("view")) ?? defaultView,
    q: one("q"),
    difficulties: all("difficulty").filter(isPatternDifficulty),
    contents: all("content").filter(isPatternContentType),
    archived: one("archived") === "1",
  };
}

/** The address of the pattern list that has `pattern`, to go back to. */
export function listHrefOf(pattern: {
  tested: boolean;
  archived: boolean;
}): string {
  return patternsHref({
    ...noFilters,
    q: "",
    view: pattern.tested ? "ready" : "making",
    archived: pattern.archived,
  });
}

/** The address of the pattern list showing `search`. */
export function patternsHref(search: PatternSearch): string {
  const params = new URLSearchParams();
  if (search.view !== defaultView) params.set("view", search.view);
  // As typed: the space ending it may be followed by another word.
  if (search.q.trim()) params.set("q", search.q);
  for (const difficulty of search.difficulties) {
    params.append("difficulty", difficulty);
  }
  for (const type of search.contents) params.append("content", type);
  if (search.archived) params.set("archived", "1");
  return params.size ? `/patterns?${params}` : "/patterns";
}
