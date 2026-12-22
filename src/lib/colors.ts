/** The plain colours. Every other name is a kind of one or more of them. */
const plainColors = {
  white: { hex: "#ffffff", names: ["white", "bel", "beo"] },
  black: { hex: "#2b2a2e", names: ["black", "crn"] },
  grey: { hex: "#98979c", names: ["grey", "gray", "siv"] },
  brown: { hex: "#8a5a3c", names: ["brown", "braon", "smedj", "smed"] },
  red: { hex: "#c8323c", names: ["red", "crven"] },
  orange: { hex: "#ee8a35", names: ["orange", "narandzast", "oranz"] },
  yellow: { hex: "#f6d049", names: ["yellow", "zut"] },
  green: { hex: "#4f9a58", names: ["green", "zelen"] },
  blue: { hex: "#4a7fc6", names: ["blue", "plav"] },
  purple: { hex: "#7e55a8", names: ["purple", "ljubicast"] },
  pink: { hex: "#ef9fc0", names: ["pink", "roz", "ruzicast"] },
};

type PlainColor = keyof typeof plainColors;

/** The more exact names, each with the plain colours it is a kind of. */
const exactColors: { hex: string; of: PlainColor[]; names: string[] }[] = [
  {
    hex: "#f6eedd",
    of: ["white", "yellow"],
    names: ["cream", "off white", "ivory", "ecru", "krem", "slonova kost"],
  },
  {
    hex: "#e3d3b8",
    of: ["white", "brown"],
    names: ["beige", "natural", "sand", "bez", "pesak"],
  },
  {
    hex: "#c9a06c",
    of: ["brown"],
    names: ["camel", "tan", "caramel", "kamel", "karamel"],
  },
  { hex: "#6b4028", of: ["brown"], names: ["chocolate", "cokolad"] },
  {
    hex: "#4e4d54",
    of: ["grey", "black"],
    names: ["charcoal", "anthracite", "antracit", "grafit"],
  },
  { hex: "#c4c6cc", of: ["grey"], names: ["silver", "srebrn", "srebr"] },
  {
    hex: "#7d1f35",
    of: ["red", "purple"],
    names: ["burgundy", "maroon", "wine", "bordo", "visnj"],
  },
  {
    hex: "#f08a78",
    of: ["pink", "red", "orange"],
    names: ["coral", "salmon", "koral", "koraln", "losos"],
  },
  {
    hex: "#b85a3a",
    of: ["red", "orange", "brown"],
    names: ["rust", "terracotta", "copper", "terakot", "cigl", "bakarn"],
  },
  {
    hex: "#f9c3a4",
    of: ["pink", "orange"],
    names: ["peach", "apricot", "breskv", "kajsij"],
  },
  { hex: "#f8df6c", of: ["yellow"], names: ["lemon", "limun"] },
  {
    hex: "#d49a2a",
    of: ["yellow"],
    names: ["mustard", "ochre", "senf", "oker"],
  },
  {
    hex: "#cfa349",
    of: ["yellow"],
    names: ["gold", "golden", "zlatn", "zlatan", "zlat"],
  },
  {
    hex: "#7c7f3f",
    of: ["green"],
    names: ["olive", "khaki", "maslinast", "maslin", "kaki"],
  },
  { hex: "#a3b596", of: ["green"], names: ["sage", "zalfij"] },
  { hex: "#a9dfc4", of: ["green"], names: ["mint", "ment"] },
  { hex: "#2f9d93", of: ["green", "blue"], names: ["teal", "petrol"] },
  {
    hex: "#48c0c4",
    of: ["green", "blue"],
    names: ["turquoise", "aqua", "tirkiz", "tirkizn"],
  },
  { hex: "#263a63", of: ["blue"], names: ["navy", "teget"] },
  { hex: "#5a5aa8", of: ["blue", "purple"], names: ["indigo"] },
  { hex: "#6a3c7d", of: ["purple"], names: ["plum"] },
  { hex: "#8a63c4", of: ["purple", "blue"], names: ["violet"] },
  {
    hex: "#c3abe3",
    of: ["purple"],
    names: ["lavender", "lilac", "lila", "lavand"],
  },
  { hex: "#d9a38f", of: ["pink"], names: ["rose gold"] },
  { hex: "#d58f9c", of: ["pink"], names: ["rose", "dusty pink", "dusty rose"] },
  {
    hex: "#d6388a",
    of: ["pink", "purple"],
    names: ["magenta", "fuchsia", "hot pink", "ciklam", "fuksij"],
  },
];

/** A colour by its name: `plain` for a plain one, `of` for a more exact one. */
type NamedColor = { hex: string; plain?: PlainColor; of?: PlainColor[] };

const colorsByName = new Map<string, NamedColor>([
  ...Object.entries(plainColors).flatMap(([plain, { hex, names }]) => {
    const color = { hex, plain: plain as PlainColor };
    return names.map((name) => [name, color] as const);
  }),
  ...exactColors.flatMap(({ names, ...color }) =>
    names.map((name) => [name, color] as const),
  ),
]);

const lightWords = ["light", "pale", "svetl"];
const darkWords = ["dark", "deep", "tamn"];

/**
 * The CSS colour that `text`, typed by a maker as a colour, is known to
 * name: a hex code, or a colour's name in English or Serbian, on its own or
 * described ("Cherry red", "svetlo plava 56"). A yarn of that colour looks
 * so: soft rather than pure. Undefined for a name it doesn't know, or for
 * more than one colour ("Red / white", "crno-bela"): no colour is better
 * than a wrong one.
 *
 * Names are listed above without diacritics, and Serbian ones without their
 * ending (crven, for crvena and crveno).
 */
export function knownColor(text: string): string | undefined {
  const typed = withoutDiacritics(text.trim().toLowerCase());
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(typed)) return typed;
  if (/[/,;&+]|\s(and|i)\s/.test(typed)) return undefined;

  const words = typed
    // Serbian writes a shade together with its colour, or apart.
    .replace(/\b(svetlo|tamno)(?=[a-z])/g, "$1 ")
    .split(/[\s-]+/)
    // The number of a shade says nothing by itself.
    .filter((word) => word && !/\d/.test(word));
  const hex = onlyColor(namedColors(words));
  if (!hex) return undefined;

  const has = (names: string[]) =>
    words.some((word) => names.includes(word) || names.includes(stem(word)));
  if (has(lightWords)) return `color-mix(in oklab, ${hex}, white 45%)`;
  if (has(darkWords)) return `color-mix(in oklab, ${hex}, black 35%)`;
  return hex;
}

/** Every colour the words name, a name of two words ("off white") as one. */
function namedColors(words: string[]): NamedColor[] {
  const find = (name: string) =>
    colorsByName.get(name) ?? colorsByName.get(stem(name));
  const found: NamedColor[] = [];
  for (let i = 0; i < words.length; i++) {
    const pair = i + 1 < words.length && find(`${words[i]} ${words[i + 1]}`);
    const color = pair || find(words[i]);
    if (color) found.push(color);
    if (pair) i++;
  }
  return found;
}

/**
 * The one colour that all of `colors` name: the exact one beside the plain
 * one it is a kind of ("wine red"). Undefined for none, or for several.
 */
function onlyColor(colors: NamedColor[]): string | undefined {
  const exact = colors.find((color) => color.of) ?? colors[0];
  const agree = colors.every(
    (color) =>
      color === exact || (color.plain && exact.of?.includes(color.plain)),
  );
  return agree ? exact?.hex : undefined;
}

function withoutDiacritics(text: string): string {
  return text.replaceAll("đ", "dj").normalize("NFD").replace(/\p{M}/gu, "");
}

/** A Serbian word without the vowel its gender and number give it. */
function stem(word: string): string {
  return word.replace(/[aeiou]$/, "");
}

/** What categories call the field that holds a colour. */
const colorField = /colou?r|\bboj[ae]\b/i;

/**
 * A variant's own colour, where one is known: the one its colour field
 * names, or else its name, as in a yarn's "Red". `fields` are its
 * category's.
 */
export function variantColor(
  fields: { id: string; name: string }[],
  variant: { name: string; fieldValues: Record<string, string> },
): string | undefined {
  const typed = fields
    .filter((field) => colorField.test(field.name))
    .map((field) => variant.fieldValues[field.id] ?? "");
  for (const text of [...typed, variant.name]) {
    const color = knownColor(text);
    if (color) return color;
  }
  return undefined;
}
