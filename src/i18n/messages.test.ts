import { describe, expect, test } from "vitest";

import { locales } from "./config";
import { catalogueKeyDifferences, messages } from "./messages";

describe("catalogueKeyDifferences", () => {
  test("lists the keys only one of two catalogues has, by their full path", () => {
    expect(
      catalogueKeyDifferences(
        { Nav: { home: "Home", logOut: "Log out" }, title: "Nook" },
        { Nav: { home: "Početna", settings: "Podešavanja" }, title: "Nook" },
      ),
    ).toEqual({
      missing: ["Nav.logOut"],
      extra: ["Nav.settings"],
    });
  });

  test("treats a message turned into a group as a difference", () => {
    expect(catalogueKeyDifferences({ a: "x" }, { a: { b: "y" } })).toEqual({
      missing: ["a"],
      extra: ["a.b"],
    });
  });
});

// The CI check: every catalogue has exactly the keys the English one has.
describe.each(locales.filter((locale) => locale !== "en"))(
  "the %s catalogue",
  (locale) => {
    test("has exactly the keys of the English catalogue", () => {
      expect(catalogueKeyDifferences(messages.en, messages[locale])).toEqual({
        missing: [],
        extra: [],
      });
    });
  },
);

/** Every message saying why something was refused, by its full path. */
function refusals(catalogue: object, path = ""): [string, string][] {
  return Object.entries(catalogue).flatMap(([key, value]) => {
    const keyPath = path ? `${path}.${key}` : key;
    if (typeof value !== "string") return refusals(value, keyPath);
    const refusal =
      /\.(errors|googleErrors)\./.test(keyPath) ||
      [
        "ResetPasswordPage.invalidLink",
        "AppPages.settings.email.same",
        "AppPages.settings.email.linkFailed",
      ].includes(keyPath);
    return refusal ? [[keyPath, value]] : [];
  });
}

// The design system's field errors: one sentence saying how to fix it.
describe.each(locales)("the %s refusals", (locale) => {
  const all = refusals(messages[locale]);

  test("are one sentence each", () => {
    // The design system words this one itself, in two sentences.
    const fixes = all.filter(([path]) => !path.endsWith(".save-failed"));
    expect(
      fixes.filter(([, message]) => {
        const text = message.replaceAll("npr. ", "");
        return !text.endsWith(".") || /[.?!…:]\s+\p{Lu}/u.test(text);
      }),
    ).toEqual([]);
  });

  test("never scold or shout", () => {
    expect(
      all.filter(([, message]) =>
        /invalid|error:|oops|isprav[na]|greška|!/i.test(message),
      ),
    ).toEqual([]);
  });
});

test.each([
  ["en", "Home for your handmade."],
  ["sr-Latn", "Dom za tvoje rukotvorine."],
] as const)("the %s descriptions are the tagline", (locale, tagline) => {
  const { Metadata, Manifest, LinkPreview, LandingPage } = messages[locale];
  expect([
    Metadata.description,
    Manifest.description,
    LinkPreview.tagline,
    LandingPage.tagline,
  ]).toEqual([tagline, tagline, tagline, tagline]);
});

/** Every message, by its full path, without its `{placeholders}`. */
function texts(catalogue: object, path = ""): [string, string][] {
  return Object.entries(catalogue).flatMap(([key, value]) => {
    const keyPath = path ? `${path}.${key}` : key;
    return typeof value === "string"
      ? [[keyPath, value.replace(/\{\w+\}/g, "")] as [string, string]]
      : texts(value, keyPath);
  });
}

// The design system's voice: warm and calm, so nothing is exclaimed.
test.each(locales)("the %s copy has no exclamation marks", (locale) => {
  expect(
    texts(messages[locale]).filter(([, message]) => message.includes("!")),
  ).toEqual([]);
});

// What the glossary calls materials and requirements, and the old word for
// a workspace. The legal pages describe the data in their own words.
test.each([
  ["en", /\b(items?|suppl(y|ies)|slots?|nook)\b/i],
  ["sr-Latn", /\b(artik\p{L}*|stavk\p{L}*|kuta\p{L}*)/iu],
] as const)("the %s copy uses the glossary's words", (locale, avoided) => {
  expect(
    texts(messages[locale]).filter(
      ([path, message]) =>
        !/^(Privacy|Terms)Page\./.test(path) && avoided.test(message),
    ),
  ).toEqual([]);
});
