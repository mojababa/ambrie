/** How a list's page keeps its search and filters in its address. */
export type ListAddress<Search extends { q: string }> = {
  /** What the address asks for, as the page read it. */
  current: Search;
  /**
   * Every filter, off, without the search. What else it leaves out (such as
   * which view is shown) isn't a filter, and stays when they're cleared.
   */
  noFilters: Partial<Search>;
  /** The page's address narrowed to `search`. */
  hrefOf: (search: Search) => string;
};

/** The address with neither search nor filters. */
export function wholeListHref<Search extends { q: string }>({
  current,
  noFilters,
  hrefOf,
}: ListAddress<Search>): string {
  return hrefOf({ ...current, ...noFilters, q: "" });
}

/** Whether the address asks for less than the whole list. */
export function isNarrowed<Search extends { q: string }>(
  address: ListAddress<Search>,
): boolean {
  return address.hrefOf(address.current) !== wholeListHref(address);
}
