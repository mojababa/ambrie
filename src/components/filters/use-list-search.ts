"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useOptimistic,
  useState,
} from "react";

/** How long typing pauses before the results follow it. */
const typingPause = 250;

/** What a list is narrowed to: its search, and whatever its page filters by. */
type AnySearch = { q: string };

/** How a page's address holds its search and filters. */
export type ListAddress<Search extends AnySearch> = {
  /** What the address asks for, as the page read it. */
  current: Search;
  /**
   * Every filter, off, without the search. What else it leaves out (such as which view is shown)
   * isn't a filter, and stays when they're cleared.
   */
  noFilters: Partial<Search>;
  /** The page's address narrowed to `search`. */
  hrefOf: (search: Search) => string;
};

/** A list's search and filters, for `ListFilters` and the page around it. */
export type ListSearch<Search extends AnySearch> = ListAddress<Search> & {
  /** What was last asked for: ahead of `current` until the page follows. */
  filters: Search;
  /** What the search field holds. */
  text: string;
  /** Changes what the field holds; the address follows after a pause. */
  type: (text: string) => void;
  /** Has the address follow what's typed without waiting for the pause. */
  searchTyped: () => void;
  /** Changes the filters, along with what's typed so far. */
  change: (changes: Partial<Search>) => void;
};

/**
 * Keeps a list's search and filters in the page's address, which changes
 * with each tick and as the user types; the page then shows what matches.
 */
export function useListSearch<Search extends AnySearch>({
  current,
  noFilters,
  hrefOf,
}: ListAddress<Search>): ListSearch<Search> {
  const router = useRouter();
  // A tick shows at once, before the page follows the address.
  const [filters, setFilters] = useOptimistic(current);
  const [adding, setAdding] = useOptimistic(false);
  // What's typed but isn't in the address yet; null when all of it is.
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? filters.q;

  function goTo(next: Search, { inPlace = false } = {}) {
    setTyped(null);
    const href = hrefOf(next);
    if (href === hrefOf(filters)) return;
    startTransition(() => {
      setFilters(next);
      // A history entry still on its way is lost to the next address: that
      // one has to add it instead, or Back would skip a step.
      if (inPlace && !adding) {
        router.replace(href, { scroll: false });
      } else {
        setAdding(true);
        router.push(href, { scroll: false });
      }
    });
  }

  /** Typing changes the address in place: Back doesn't undo it by letter. */
  function searchTyped() {
    if (typed !== null) goTo({ ...filters, q: typed }, { inPlace: true });
  }

  const onTypingPause = useEffectEvent(searchTyped);
  useEffect(() => {
    if (typed === null) return;
    const pause = setTimeout(onTypingPause, typingPause);
    return () => clearTimeout(pause);
  }, [typed]);

  return {
    current,
    noFilters,
    hrefOf,
    filters,
    text,
    type: setTyped,
    searchTyped,
    change: (changes) => goTo({ ...filters, q: text, ...changes }),
  };
}
