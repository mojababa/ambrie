// Text about crochet, from US stitch terms into UK ones or back.

import { stitchLabel, stitchNames, type CrochetStitch } from "./crochet";
import type { Terminology } from "./terminology";

/** The full names of the stitches that US and UK patterns name differently. */
const fullNames: Record<Terminology, Partial<Record<CrochetStitch, string>>> = {
  us: {
    single: "single crochet",
    "half-double": "half double crochet",
    double: "double crochet",
    treble: "treble crochet",
    "double-treble": "double treble crochet",
  },
  uk: {
    single: "double crochet",
    "half-double": "half treble crochet",
    double: "treble crochet",
    treble: "double treble crochet",
    "double-treble": "triple treble crochet",
  },
};

/** Taller stitches than the app knows, which end in the name of one it does. */
const tallerNames = ["triple treble", "quadruple treble"];

/** These are often written without their "crochet"; the others aren't. */
const withoutCrochet = (name: string) =>
  name.replace(/(?<=treble|half double) crochet$/, "");

const withoutSpaces = (name: string) => name.replaceAll(" ", "");

/** What to write in `to` for each name in `from`, in lower case. */
function translations(from: Terminology, to: Terminology): Map<string, string> {
  const names = new Map(tallerNames.map((name) => [name, name]));
  for (const [stitch, name] of Object.entries(fullNames[from])) {
    const translated = fullNames[to][stitch as CrochetStitch]!;
    names.set(withoutCrochet(name), withoutCrochet(translated));
    names.set(name, translated);
  }
  for (const [name, stitch] of stitchNames(from)) {
    const translated = stitchLabel({ stitch }, to);
    // The same in both, whichever of its names is used, or already as `to`
    // writes it: a UK pattern may have `sl st` too.
    if (translated === stitchLabel({ stitch }, from)) continue;
    if (withoutSpaces(translated) === withoutSpaces(name)) continue;
    names.set(name, translated);
  }
  return names;
}

/** What may be between the words of a name on one line: `half-double crochet`. */
const gap = /-|[^\S\r\n]+/g;

/** The names to replace, and how to find them in a text, one or several. */
function dictionary(from: Terminology, to: Terminology) {
  const names = translations(from, to);
  const longestFirst = [...names.keys()].sort((a, b) => b.length - a.length);
  const anyName = longestFirst
    .map((name) => name.replaceAll(" ", `(?:${gap.source})`))
    .join("|");
  // Whole words only, but next to a number too, as in `2sc` or `sc2tog`.
  const pattern = new RegExp(`(?<!\\p{L})(${anyName})(s?)(?!\\p{L})`, "giu");
  return { names, pattern };
}

/** By the terms a text is written in: there's only one other to read it in. */
const dictionaries: Record<Terminology, ReturnType<typeof dictionary>> = {
  us: dictionary("us", "uk"),
  uk: dictionary("uk", "us"),
};

const capitalized = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1);

/** `translated`, with the capitals and the gaps between words of `written`. */
function writtenLike(written: string, translated: string): string {
  const gaps = written.match(gap) ?? [];
  const words = written.split(gap);
  const isCapitalized = (word: string) => word === capitalized(word);
  const allCapitals = written === written.toUpperCase();
  const eachCapitalized = words.length > 1 && words.every(isCapitalized);

  return translated
    .split(" ")
    .map((word, index) => {
      if (allCapitals) return word.toUpperCase();
      const capital = index === 0 ? isCapitalized(words[0]) : eachCapitalized;
      return capital ? capitalized(word) : word;
    })
    .reduce((text, word, index) => text + (gaps[index - 1] ?? " ") + word);
}

/**
 * `text`, written in the stitch terms `from`, in the terms `to`: the
 * stitches' abbreviations, also in increases and decreases such as
 * `sc2tog`, and the full names of the basic stitches. All are replaced in
 * one pass, so that a US `sc` that became a UK `dc` stays one. Everything
 * else stays as written, and it needn't be a row that reads as stitches.
 */
export function translateTerms(
  text: string,
  from: Terminology,
  to: Terminology,
): string {
  if (from === to) return text;
  const { names, pattern } = dictionaries[from];
  return text.replace(pattern, (written, name: string, plural: string) => {
    const translated = names.get(name.toLowerCase().replace(gap, " "));
    if (translated === undefined) return written;
    // Several slip stitches are `ss` too.
    const ending = translated === "ss" ? "" : plural;
    return writtenLike(name, translated) + ending;
  });
}
