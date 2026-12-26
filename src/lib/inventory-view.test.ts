import { describe, expect, test } from "vitest";

import { inventoryViewScript } from "./inventory-view";

/**
 * Runs the inline script the way a browser would before first paint, with
 * `stored` in localStorage, and says which view `<html>` asks for, if any.
 */
function viewOnFirstPaint(stored: string | null | Error) {
  const dataset: { inventoryView?: string } = {};
  const localStorage = {
    getItem(key: string) {
      if (stored instanceof Error) throw stored;
      return key === "inventory-view" ? stored : null;
    },
  };
  new Function("document", "localStorage", inventoryViewScript)(
    { documentElement: { dataset } },
    localStorage,
  );
  return dataset.inventoryView;
}

describe("inventoryViewScript", () => {
  test("asks for the view chosen on this device", () => {
    expect(viewOnFirstPaint("list")).toBe("list");
    expect(viewOnFirstPaint("swatches")).toBe("swatches");
    expect(viewOnFirstPaint("cards")).toBe("cards");
  });

  test("leaves the default when nothing, an unknown view or blocked storage says otherwise", () => {
    for (const stored of [null, "shelves", new Error("SecurityError")]) {
      expect(viewOnFirstPaint(stored)).toBeUndefined();
    }
  });
});
