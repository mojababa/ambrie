"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useOptimistic,
  useState,
} from "react";

import type { ListAddress } from "@/lib/list-address";

/** How long typing pauses before the results follow it. */
const typingPause = 250;

/** A list's search and filters, for `ListFilters` and the page around it. */
export type ListSearch<Search extends { q: string }> = ListAddress<Search> & {
  /** What was last asked for: ahead of `current` until the page follows. */
  asked: Search;
  /** What the search field holds. */
  text: string;
  /** Changes what the field holds; the address follows after a pause. */
  setText: (text: string) => void;
  /** Has the address follow what's typed without waiting for the pause. */
  searchTyped: () => void;
  /** Changes the filters, along with what's typed so far. */
  change: (changes: Partial<Search>) => void;
};

/**
 * Keeps a list's search and filters in the page's address, which changes
 * with each tick and as the user types; the page then shows what matches.
 */
export function useListSearch<Search extends { q: string }>({
  current,
  noFilters,
  hrefOf,
}: ListAddress<Search>): ListSearch<Search> {
  const router = useRouter();
  // A tick shows at once, before the page follows the address.
  const [asked, setAsked] = useOptimistic(current);
  const [adding, setAdding] = useOptimistic(false);
  // What's typed but isn't in the address yet; null when all of it is.
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? asked.q;

  function goTo(next: Search, { inPlace = false } = {}) {
    setTyped(null);
    const href = hrefOf(next);
    if (href === hrefOf(asked)) return;
    startTransition(() => {
      setAsked(next);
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
    if (typed !== null) goTo({ ...asked, q: typed }, { inPlace: true });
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
    asked,
    text,
    setText: setTyped,
    searchTyped,
    change: (changes) => goTo({ ...asked, q: text, ...changes }),
  };
}
