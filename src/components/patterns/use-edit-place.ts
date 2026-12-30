import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

import {
  parsePatternEdit,
  patternEditHref,
  type PatternEditPlace,
} from "@/lib/pattern-edit";

/** Hear of `goTo`, which the browser doesn't announce as it does Back. */
const listeners = new Set<() => void>();

function onMove(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

/**
 * Where on a pattern's edit page the maker is, and a way to go elsewhere on
 * it. The page has all of it already, so only the address changes: nothing
 * is fetched, and what's typed stays. Going somewhere adds a history entry,
 * unless it's `inPlace`.
 *
 * The place is read from the browser's address, not from the router: after a
 * reload, Back makes Next.js 16.5 load the page again, twice, and one more
 * Back meanwhile leaves `useSearchParams` where it was, for good.
 */
export function useEditPlace(patternId: string) {
  // On the server, and while the address is still, or already, another page's.
  const routed = useSearchParams().toString();
  const pathname = patternEditHref(patternId, { section: "parts", part: null });
  const search = useSyncExternalStore(
    onMove,
    () =>
      window.location.pathname === pathname ? window.location.search : routed,
    () => routed,
  );
  const place = parsePatternEdit(new URLSearchParams(search));

  function goTo(change: Partial<PatternEditPlace>, { inPlace = false } = {}) {
    const now = parsePatternEdit(new URLSearchParams(window.location.search));
    const href = patternEditHref(patternId, { ...now, ...change });
    if (href === patternEditHref(patternId, now)) return;
    if (inPlace) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
    for (const listener of listeners) listener();
  }

  return [place, goTo] as const;
}
