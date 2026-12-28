import { patternViews, type PatternView } from "./patterns";

/** What the pattern list shows. The page's address holds it. */
export type PatternSearch = {
  /** `view` in the address: `defaultView` without one. */
  view: PatternView;
  /** `q`. */
  q: string;
  /** A kind of content, or "" for all (`content`). */
  content: string;
  /** Only what's archived (`archived=1`). */
  archived: boolean;
};

/** The view shown when the address names none. */
export const defaultView: PatternView = "ready";

/** Every filter, off. The view isn't one: it stays when they're cleared. */
export const noFilters: Pick<PatternSearch, "content" | "archived"> = {
  content: "",
  archived: false,
};

/** Reads the view, search and filters from the address's parameters. */
export function parsePatternSearch(
  params: Record<string, string | string[] | undefined>,
): PatternSearch {
  const one = (name: string) =>
    [params[name] ?? []].flat().find((value) => value.trim()) ?? "";
  return {
    view: patternViews.find((known) => known === one("view")) ?? defaultView,
    q: one("q"),
    content: one("content"),
    archived: one("archived") === "1",
  };
}

/** The address of the pattern list showing `search`. */
export function patternsHref(search: PatternSearch): string {
  const params = new URLSearchParams();
  if (search.view !== defaultView) params.set("view", search.view);
  if (search.q.trim()) params.set("q", search.q);
  if (search.content) params.set("content", search.content);
  if (search.archived) params.set("archived", "1");
  return params.size ? `/patterns?${params}` : "/patterns";
}
