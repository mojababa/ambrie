import { useSearchParams } from "next/navigation";

import {
  parsePatternEdit,
  patternEditHref,
  type PatternEditPlace,
} from "@/lib/pattern-edit";

/**
 * Where on a pattern's edit page the maker is, and a way to go elsewhere on
 * it. The page has all of it already, so only the address changes: nothing
 * is fetched, and what's typed stays. Going somewhere adds a history entry,
 * unless it's `inPlace`.
 */
export function useEditPlace(patternId: string) {
  const place = parsePatternEdit(useSearchParams());

  function goTo(change: Partial<PatternEditPlace>, { inPlace = false } = {}) {
    const now = parsePatternEdit(new URLSearchParams(window.location.search));
    const href = patternEditHref(patternId, { ...now, ...change });
    if (href === patternEditHref(patternId, now)) return;
    if (inPlace) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
  }

  return [place, goTo] as const;
}
