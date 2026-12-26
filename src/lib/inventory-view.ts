/**
 * How the Inventory shows its variants, kept on each device like the theme
 * (./theme.ts): Cards to look closely, List to scan, Swatches to choose by
 * colour.
 */
export const inventoryViews = ["cards", "list", "swatches"] as const;
export type InventoryView = (typeof inventoryViews)[number];

/** `value` when it is a view, else Cards. */
export function toInventoryView(value: unknown): InventoryView {
  return (inventoryViews as readonly unknown[]).includes(value)
    ? (value as InventoryView)
    : "cards";
}

/** Where this device keeps the view, in localStorage. */
export const inventoryViewStorageKey = "inventory-view";

/**
 * Runs in <head> before first paint: puts the stored view on <html>, as
 * `data-inventory-view`, for the `view-*` variants in globals.css. Without
 * one, or with storage blocked, they show Cards. The page then keeps it up to
 * date (src/components/inventory/view-preference.ts).
 */
export const inventoryViewScript = `(function(){var v;try{v=localStorage.getItem(${JSON.stringify(inventoryViewStorageKey)})}catch(e){}if(${JSON.stringify(inventoryViews)}.includes(v))document.documentElement.dataset.inventoryView=v})()`;
