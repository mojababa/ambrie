import { describe, expect, test } from "vitest";

import { knownColor, variantColor } from "./colors";

describe("knownColor", () => {
  test("knows a colour by its name, however it is capitalised", () => {
    expect(knownColor("Red")).toBe("#c8323c");
    expect(knownColor("  mint ")).toBe(knownColor("Mint"));
    expect(knownColor("Mint")).toBeDefined();
  });

  test("knows Serbian names in any gender, with or without diacritics", () => {
    for (const name of ["Crvena", "crveno", "crven", "Red"]) {
      expect(knownColor(name)).toBe("#c8323c");
    }
    expect(knownColor("Žuta")).toBe(knownColor("yellow"));
    expect(knownColor("zuta")).toBe(knownColor("yellow"));
    expect(knownColor("Smeđa")).toBe(knownColor("brown"));
    expect(knownColor("Ružičasta")).toBe(knownColor("pink"));
    expect(knownColor("roza")).toBe(knownColor("pink"));
    expect(knownColor("slonova kost")).toBe(knownColor("ivory"));
  });

  test("takes a hex code as it is", () => {
    expect(knownColor("#6FD3A0")).toBe("#6fd3a0");
    expect(knownColor("#abc")).toBe("#abc");
    expect(knownColor("#12")).toBeUndefined();
  });

  test("leaves out shade numbers", () => {
    expect(knownColor("56 Red")).toBe("#c8323c");
    expect(knownColor("Red 056")).toBe("#c8323c");
    expect(knownColor("56")).toBeUndefined();
  });

  test("knows a described colour by the colour it describes", () => {
    expect(knownColor("Cherry red")).toBe("#c8323c");
    expect(knownColor("navy blue")).toBe(knownColor("navy"));
    expect(knownColor("Off-white")).toBe(knownColor("cream"));
    expect(knownColor("Red heather")).toBe("#c8323c");
  });

  test("takes the more exact of two names for the same colour", () => {
    for (const [described, exact] of [
      ["wine red", "wine"],
      ["bordo crvena", "burgundy"],
      ["teget plava", "navy"],
      ["petrol blue", "petrol"],
      ["maslinasto zelena", "olive"],
      ["mint green", "mint"],
      ["krem bela", "cream"],
    ]) {
      expect(knownColor(described), described).toBe(knownColor(exact));
    }
    expect(knownColor("rose gold")).not.toBe(knownColor("gold"));
  });

  test("tells light and dark shades from the colour itself", () => {
    const blue = knownColor("blue");
    expect(knownColor("light blue")).toBeDefined();
    expect(knownColor("light blue")).not.toBe(blue);
    expect(knownColor("dark blue")).not.toBe(blue);
    expect(knownColor("svetlo plava")).toBe(knownColor("light blue"));
    expect(knownColor("Tamnoplava")).toBe(knownColor("dark blue"));
    expect(knownColor("pale blue")).toBe(knownColor("light blue"));
  });

  test("doesn't guess at names it doesn't know, or at several colours", () => {
    expect(knownColor("Juniper")).toBeUndefined();
    expect(knownColor("")).toBeUndefined();
    expect(knownColor("constructor")).toBeUndefined();
    expect(knownColor("Red / white")).toBeUndefined();
    expect(knownColor("red and white")).toBeUndefined();
    expect(knownColor("crvena i bela")).toBeUndefined();
    for (const several of [
      "crno-bela",
      "black white",
      "Red with white",
      "plavo-zelena",
      "blue-green",
    ]) {
      expect(knownColor(several), several).toBeUndefined();
    }
  });
});

describe("variantColor", () => {
  const brand = { id: "brand", name: "Brand" };
  const color = { id: "color", name: "Color" };

  test("is the colour its colour field names, whatever the field is called", () => {
    const variant = { name: "Red", fieldValues: { color: "Mint" } };
    for (const name of ["Color", "Main colour", "Boja"]) {
      expect(variantColor([brand, { ...color, name }], variant)).toBe(
        knownColor("mint"),
      );
    }
  });

  test("is the colour its own name says, when no field knows one", () => {
    expect(
      variantColor([brand], { name: "Red", fieldValues: { brand: "Alize" } }),
    ).toBe(knownColor("red"));
    expect(
      variantColor([color], { name: "Red", fieldValues: { color: "Juniper" } }),
    ).toBe(knownColor("red"));
  });

  test("isn't taken from the other fields", () => {
    expect(
      variantColor([brand, color], { name: "", fieldValues: { brand: "Red" } }),
    ).toBeUndefined();
  });
});
