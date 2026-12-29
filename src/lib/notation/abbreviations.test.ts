import { describe, expect, test } from "vitest";

import { abbreviationsIn } from "./abbreviations";
import type { Terminology } from "./terminology";

/** Each abbreviation with what it stands for: `sc = single`. */
const listed = (
  rows: string[],
  terminology: Terminology,
  shownIn?: Terminology,
) =>
  abbreviationsIn(rows, terminology, shownIn).map((abbreviation) =>
    abbreviation.kind === "loop"
      ? `${abbreviation.label} = ${abbreviation.loop} loop`
      : `${abbreviation.label} = ${abbreviation.stitch}` +
        (abbreviation.base ? ` of ${abbreviation.base}` : ""),
  );

describe("the abbreviations rows use", () => {
  test("are each stitch once, in the same order whatever the rows' order", () => {
    const rows = ["6 sc in MR", "inc x6", "(sc, inc) x6", "ch 1, turn"];
    const expected = ["MR = magic-ring", "ch = chain", "sc = single"];
    expect(listed(rows, "us")).toEqual([...expected, "inc = increase"]);
    expect(listed(rows.toReversed(), "us")).toEqual([
      ...expected,
      "inc = increase",
    ]);
  });

  test("are in the terms the rows are written in", () => {
    expect(listed(["sl st, sc, hdc, dc, tr, dtr"], "us")).toEqual([
      "sl st = slip-stitch",
      "sc = single",
      "hdc = half-double",
      "dc = double",
      "tr = treble",
      "dtr = double-treble",
    ]);
    // The same names, one stitch down: a UK dc is a US sc.
    expect(listed(["ss, dc, htr, tr, dtr, trtr"], "uk")).toEqual([
      "ss = slip-stitch",
      "dc = single",
      "htr = half-double",
      "tr = double",
      "dtr = treble",
      "trtr = double-treble",
    ]);
  });

  test("are shown in other terms than the rows are written in", () => {
    expect(listed(["sl st, sc, dc, hdc2tog, inc"], "us", "uk")).toEqual([
      "ss = slip-stitch",
      "dc = single",
      "tr = double",
      "inc = increase",
      "htr dec = decrease of half-double",
    ]);
    // An htr isn't read in US terms, so it's no more a stitch in UK ones.
    expect(listed(["htr 6", "tr 3"], "us", "uk")).toEqual(["dtr = treble"]);
  });

  test("have the loops after the stitches", () => {
    expect(listed(["FLO: sc 6", "blo hdc 3", "in FLO, sc 6"], "us")).toEqual([
      "sc = single",
      "hdc = half-double",
      "BLO = back loop",
      "FLO = front loop",
    ]);
  });

  test("tell increases and decreases of a named stitch apart", () => {
    expect(
      listed(["hdc inc, sc2tog, sc dec", "inc, dec, invdec"], "us"),
    ).toEqual([
      "inc = increase",
      "hdc inc = increase of half-double",
      "dec = decrease",
      "sc dec = decrease of single",
      "invdec = invisible-decrease",
    ]);
    expect(listed(["dc2tog"], "uk")).toEqual(["dc dec = decrease of single"]);
  });

  test("leave out rows that can't be read as stitches", () => {
    expect(listed(["Sew on 2 dc of the ear", "tr 3"], "us")).toEqual([
      "tr = treble",
    ]);
    // Read in the other terms, it isn't a stitch.
    expect(listed(["htr 6"], "us")).toEqual([]);
    expect(listed([], "us")).toEqual([]);
    expect(listed(["", "Fasten off."], "uk")).toEqual([]);
  });
});
