import { devicePreference } from "@/lib/device-preference";
import { inventoryViewStorageKey, toInventoryView } from "@/lib/inventory-view";

// In the browser only. The inline script in the root layout puts the view in
// place before first paint (src/lib/inventory-view.ts); this keeps it there.

/** The Inventory view chosen on this device. */
export const viewPreference = devicePreference(
  inventoryViewStorageKey,
  toInventoryView,
);

/** Puts the chosen view on <html>, for the `view-*` variants in globals.css. */
export function applyViewPreference() {
  document.documentElement.dataset.inventoryView = viewPreference.stored();
}
