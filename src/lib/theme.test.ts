import { describe, expect, test } from "vitest";

import { themeScript } from "./theme";

/**
 * Runs the inline script the way a browser would before first paint, on a
 * page with `stored` in localStorage and a device in light or dark, and
 * says which theme `<html>` ends up in.
 */
function themeOnFirstPaint({
  stored,
  device,
}: {
  stored: string | null | Error;
  device: "light" | "dark";
}) {
  const classes = new Set<string>();
  const document = {
    documentElement: {
      classList: {
        toggle(name: string, force: boolean) {
          if (force) classes.add(name);
          else classes.delete(name);
        },
      },
    },
  };
  const localStorage = {
    getItem() {
      if (stored instanceof Error) throw stored;
      return stored;
    },
  };
  const matchMedia = (query: string) => ({
    matches: query === "(prefers-color-scheme: dark)" && device === "dark",
  });
  new Function("document", "localStorage", "matchMedia", themeScript)(
    document,
    localStorage,
    matchMedia,
  );
  return classes.has("dark") ? "dark" : "light";
}

describe("themeScript", () => {
  test("follows the device when nothing is stored", () => {
    expect(themeOnFirstPaint({ stored: null, device: "dark" })).toBe("dark");
    expect(themeOnFirstPaint({ stored: null, device: "light" })).toBe("light");
  });

  test("a stored Light or Dark wins over the device", () => {
    expect(themeOnFirstPaint({ stored: "dark", device: "light" })).toBe("dark");
    expect(themeOnFirstPaint({ stored: "light", device: "dark" })).toBe(
      "light",
    );
  });

  test("Device setting, an unknown value or blocked storage follow the device", () => {
    for (const stored of ["system", "sepia", new Error("SecurityError")]) {
      expect(themeOnFirstPaint({ stored, device: "dark" })).toBe("dark");
      expect(themeOnFirstPaint({ stored, device: "light" })).toBe("light");
    }
  });
});
