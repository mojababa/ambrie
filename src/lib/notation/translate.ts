// Text about crochet, from US stitch terms into UK ones or back.

import { stitchLabel, stitchNames, type CrochetStitch } from "./crochet";
import { terminologies, type Terminology } from "./terminology";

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

/** A treble is often written without its "crochet"; other stitches aren't. */
const withoutCrochet = (name: string) =>
  name.replace(/(?<=treble) crochet$/, "");

/** What to write in `to` for each name in `from`, in lower case. */
function translations(from: Terminology, to: Terminology): Map<string, string> {
  const names = new Map<string, string>();
  function add(name: string, translated: string) {
    names.set(name, translated);
    names.set(`${name}s`, `${translated}s`);
  }

  for (const name of tallerNames) add(name, name);
  for (const [stitch, name] of Object.entries(fullNames[from])) {
    const translated = fullNames[to][stitch as CrochetStitch]!;
    add(withoutCrochet(name), withoutCrochet(translated));
    add(name, translated);
  }
  for (const [name, stitch] of stitchNames(from)) {
    const translated = stitchLabel({ stitch }, to);
    // Written the same in both: whichever of its names is used stays.
    if (translated === stitchLabel({ stitch }, from)) continue;
    add(name, translated);
    // Several are "ss" too.
    if (stitch === "slip-stitch") names.set(`${name}s`, translated);
  }
  return names;
}

/** Whatever may be between the words of a name, as in `half-double crochet`. */
const gap = /[\s-]+/g;

/** The names to replace, and how to find them in a text. */
function dictionary(from: Terminology, to: Terminology) {
  const names = translations(from, to);
  const longestFirst = [...names.keys()].sort((a, b) => b.length - a.length);
  const anyName = longestFirst
    .map((name) => name.replaceAll(" ", gap.source))
    .join("|");
  // Whole words only, but next to a number too, as in `2sc` or `sc2tog`.
  const pattern = new RegExp(`(?<!\\p{L})(?:${anyName})(?!\\p{L})`, "giu");
  return { names, pattern };
}

const dictionaries = {
  us: dictionary("us", "uk"),
  uk: dictionary("uk", "us"),
} satisfies Record<Terminology, unknown>;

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
  return text.replace(pattern, (written) => {
    const translated = names.get(written.toLowerCase().replace(gap, " "));
    return translated ? writtenLike(written, translated) : written;
  });
}

/** Whether `text`, written in `terminology`, reads differently in other terms. */
export function differsByTerms(
  text: string,
  terminology: Terminology,
): boolean {
  return terminologies.some(
    (other) => translateTerms(text, terminology, other) !== text,
  );
}
