import { describe, expect, test } from "vitest";

import { translateTerms } from "./translate";

describe("a text in US terms, read in UK ones", () => {
  test.each([
    // A US sc is a UK dc, and a US dc a UK tr: swapped once, not twice.
    ["2 sc, dc, 3 tr", "2 dc, tr, 3 dtr"],
    ["sl st, sc, hdc, dc, tr, dtr", "ss, dc, htr, tr, dtr, trtr"],
    ["sc2tog, hdc 2 tog, dc3tog", "dc2tog, htr 2 tog, tr3tog"],
    ["sc inc, hdc dec", "dc inc, htr dec"],
    ["Rnd 3: (2sc, inc) x6 [24 sc]", "Rnd 3: (2dc, inc) x6 [24 dc]"],
    // Rows that can't be read as stitches, too.
    ["sc in each st around, until 5cm", "dc in each st around, until 5cm"],
    ["Skip 2 sts, 5-dc shell; tr/ch-1.", "Skip 2 sts, 5-tr shell; dtr/ch-1."],
    ["14 sc × 16 rows\n= 10 cm", "14 dc × 16 rows\n= 10 cm"],
    ["in the next 2 dcs", "in the next 2 trs"],
    ["3 sl sts, slst", "3 ss, ss"],
  ])("%s", (text, expected) => {
    expect(translateTerms(text, "us", "uk")).toBe(expected);
  });
});

describe("a text in UK terms, read in US ones", () => {
  test.each([
    ["2 dc, tr, 3 dtr", "2 sc, dc, 3 tr"],
    ["ss, dc, htr, tr, dtr, trtr", "sl st, sc, hdc, dc, tr, dtr"],
    ["dc2tog, htr inc, ttr", "sc2tog, hdc inc, dtr"],
    // Written like in US patterns already.
    ["3 sl sts, slst, SL st to first dc", "3 sl sts, slst, SL st to first sc"],
    ["dc in each st around, then tr", "sc in each st around, then dc"],
  ])("%s", (text, expected) => {
    expect(translateTerms(text, "uk", "us")).toBe(expected);
  });
});

describe("a text is left as it is", () => {
  test.each([
    // The same in both terms, whichever of its names is used.
    "6 inc in magic ring, ch 1, inv dec, BLO",
    "Stuff the head & sew it on – 2 rows from the edge.",
    // Only parts of other words.
    "Discard the scraps; try a trćak",
    "",
  ])("when it names no stitch that differs: %s", (text) => {
    expect(translateTerms(text, "us", "uk")).toBe(text);
    expect(translateTerms(text, "uk", "us")).toBe(text);
  });

  test("when it's in the terms asked for", () => {
    const text = "slst, ss, 2 sc, Dc2tog, ttr, half double crochet";
    expect(translateTerms(text, "us", "us")).toBe(text);
    expect(translateTerms(text, "uk", "uk")).toBe(text);
  });
});

describe("full names of the basic stitches", () => {
  test("in US terms, read in UK ones", () => {
    const text =
      "single crochet, half double crochet, double crochet, " +
      "treble crochet, double treble crochet, slip stitch";
    const uk =
      "double crochet, half treble crochet, treble crochet, " +
      "double treble crochet, triple treble crochet, slip stitch";
    expect(translateTerms(text, "us", "uk")).toBe(uk);
    expect(translateTerms(uk, "uk", "us")).toBe(text);
  });

  test.each([
    ["sc = single crochet", "dc = double crochet"],
    [
      "2 single crochets, a front post double crochet",
      "2 double crochets, a front post treble crochet",
    ],
    ["half-double  crochet", "half-treble  crochet"],
    ["1 half double in next st", "1 half treble in next st"],
    // Words of two lines, or either side of a dash, aren't one name.
    [
      "Work 1 treble\nCrochet around the edge",
      "Work 1 double treble\nCrochet around the edge",
    ],
    ["1 treble - crochet loosely", "1 double treble - crochet loosely"],
    ["6 sl\nst", "6 sl\nst"],
    ["1 treble in the corner", "1 double treble in the corner"],
    // One the app doesn't know isn't the shorter name inside it.
    ["triple treble crochet", "triple treble crochet"],
    [
      "single strand, double the yarn, crochet loosely",
      "single strand, double the yarn, crochet loosely",
    ],
  ])("%j from US to UK", (text, expected) => {
    expect(translateTerms(text, "us", "uk")).toBe(expected);
  });

  test.each([
    // UK patterns often leave "crochet" out after a treble.
    ["1 treble, 2 half trebles", "1 double crochet, 2 half doubles"],
    ["1 double treble, 1 triple treble", "1 treble, 1 double treble"],
    ["quadruple treble", "quadruple treble"],
    ["1 treble\n\nCrochet hook 4 mm", "1 double crochet\n\nCrochet hook 4 mm"],
  ])("%j from UK to US", (text, expected) => {
    expect(translateTerms(text, "uk", "us")).toBe(expected);
  });
});

describe("capitals are kept", () => {
  test.each([
    ["Sc 6, SC 6, SC2TOG, Sc2tog", "Dc 6, DC 6, DC2TOG, Dc2tog"],
    ["Sl st, SL ST, Sl St", "Ss, SS, Ss"],
    ["SCs, DCs, HDCS, Scs, SL STs", "DCs, TRs, HTRS, Dcs, SS"],
    ["Single crochet, Single Crochet", "Double crochet, Double Crochet"],
    [
      "Treble Crochet, TREBLE CROCHET",
      "Double Treble Crochet, DOUBLE TREBLE CROCHET",
    ],
  ])("%s from US to UK", (text, expected) => {
    expect(translateTerms(text, "us", "uk")).toBe(expected);
  });

  test("from UK to US", () => {
    expect(translateTerms("Ss, SS, Dc, Treble", "uk", "us")).toBe(
      "Sl st, SL ST, Sc, Double crochet",
    );
  });
});
