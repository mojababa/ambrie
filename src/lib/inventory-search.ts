import * as listAddress from "./list-address";

/** What the Inventory is narrowed to. The page's address holds it. */
export type InventorySearch = {
  /** `q` in the address. */
  q: string;
  /** A category's id, or "" for all (`category`). */
  category: string;
  /** Wanted values by field id (`f.<id>`, once per value). */
  fieldValues: Record<string, string[]>;
  /** Only variants running low (`low=1`). */
  lowStock: boolean;
  /** Only what's archived (`archived=1`). */
  archived: boolean;
};

/** The Inventory without filters. */
export const noFilters: Omit<InventorySearch, "q"> = {
  category: "",
  fieldValues: {},
  lowStock: false,
  archived: false,
};

/** What choosing a category changes: only its own fields can be wanted. */
export const inCategory = (
  id: string,
): Pick<InventorySearch, "category" | "fieldValues"> => ({
  category: id,
  fieldValues: {},
});

/** Whether `search` asks for less than the whole Inventory. */
export function isNarrowed(search: InventorySearch): boolean {
  return listAddress.isNarrowed({
    current: search,
    noFilters,
    hrefOf: inventoryHref,
  });
}

/** Reads the search and filters from the address's parameters. */
export function parseInventorySearch(
  params: Record<string, string | string[] | undefined>,
): InventorySearch {
  const all = (name: string) =>
    [params[name] ?? []].flat().filter((value) => value.trim());
  const one = (name: string) => all(name)[0] ?? "";
  return {
    q: one("q"),
    category: one("category"),
    fieldValues: Object.fromEntries(
      Object.keys(params)
        .filter((name) => name.startsWith("f.") && all(name).length)
        .map((name) => [name.slice(2), all(name)]),
    ),
    lowStock: one("low") === "1",
    archived: one("archived") === "1",
  };
}

/** The address of the Inventory narrowed to `search`. */
export function inventoryHref(search: InventorySearch): string {
  const params = new URLSearchParams();
  // As typed: the space ending it may be followed by another word.
  if (search.q.trim()) params.set("q", search.q);
  if (search.category) params.set("category", search.category);
  for (const [fieldId, values] of Object.entries(search.fieldValues)) {
    for (const value of values) params.append(`f.${fieldId}`, value);
  }
  if (search.lowStock) params.set("low", "1");
  if (search.archived) params.set("archived", "1");
  return params.size ? `/inventory?${params}` : "/inventory";
}
