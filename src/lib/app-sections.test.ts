import { describe, expect, test } from "vitest";

import { isInSection } from "./app-sections";

describe("isInSection", () => {
  test("a section's own page and the pages under it are in it", () => {
    expect(isInSection("/inventory", "/inventory")).toBe(true);
    expect(isInSection("/inventory/categories", "/inventory")).toBe(true);
    expect(isInSection("/inventory/items/42", "/inventory")).toBe(true);
  });

  test("other sections' pages are not, even with the same start", () => {
    expect(isInSection("/patterns", "/inventory")).toBe(false);
    expect(isInSection("/projectsarchive", "/projects")).toBe(false);
    expect(isInSection("/", "/home")).toBe(false);
  });

  // Pages are prerendered under the hidden locale segment the proxy
  // rewrites to, so that's the path they see on the server.
  test("the hidden locale segment is ignored", () => {
    expect(isInSection("/en/home", "/home")).toBe(true);
    expect(isInSection("/sr-Latn/inventory/categories", "/inventory")).toBe(
      true,
    );
    expect(isInSection("/en/patterns", "/inventory")).toBe(false);
    expect(isInSection("/en", "/home")).toBe(false);
  });
});
