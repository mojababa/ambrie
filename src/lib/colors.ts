/**
 * The colours makers name most, in English and Serbian, as a yarn of that
 * colour looks: soft rather than pure. Names are written without
 * diacritics, and Serbian adjectives without their ending (crven, for
 * crvena and crveno).
 */
const colorNames: [hex: string, ...names: string[]][] = [
  ["#ffffff", "white", "bel", "beo"],
  ["#f6eedd", "cream", "off white", "ivory", "ecru", "krem", "slonovac"],
  ["#e3d3b8", "beige", "natural", "sand", "bez", "pesak"],
  ["#c9a06c", "camel", "tan", "caramel", "kamel", "karamel"],
  ["#8a5a3c", "brown", "chocolate", "braon", "smedj", "smed", "cokolad"],
  ["#2b2a2e", "black", "crn"],
  ["#98979c", "grey", "gray", "siv"],
  ["#4e4d54", "charcoal", "anthracite", "antracit", "grafit"],
  ["#c4c6cc", "silver", "srebrn"],
  ["#c8323c", "red", "crven"],
  ["#7d1f35", "burgundy", "maroon", "wine", "bordo"],
  ["#f08a78", "coral", "salmon", "koral", "koraln", "losos"],
  ["#b85a3a", "rust", "terracotta", "copper", "terakot", "cigl", "bakarn"],
  ["#ee8a35", "orange", "narandzast", "oranz"],
  ["#f9c3a4", "peach", "apricot", "breskv", "kajsij"],
  ["#f6d049", "yellow", "lemon", "zut", "limun"],
  ["#d49a2a", "mustard", "ochre", "senf", "oker"],
  ["#cfa349", "gold", "golden", "zlatn", "zlatan"],
  ["#4f9a58", "green", "zelen"],
  ["#7c7f3f", "olive", "khaki", "maslinast", "maslin", "kaki"],
  ["#a3b596", "sage", "zalfij"],
  ["#a9dfc4", "mint", "ment"],
  ["#2f9d93", "teal", "petrol"],
  ["#48c0c4", "turquoise", "aqua", "tirkiz", "tirkizn"],
  ["#4a7fc6", "blue", "plav"],
  ["#263a63", "navy", "navy blue", "teget"],
  ["#5a5aa8", "indigo"],
  ["#7e55a8", "purple", "violet", "plum", "ljubicast"],
  ["#c3abe3", "lavender", "lilac", "lila", "lavand"],
  ["#ef9fc0", "pink", "roze", "rozikast"],
  ["#d58f9c", "rose", "dusty pink", "dusty rose", "ruz"],
  ["#d6388a", "magenta", "fuchsia", "hot pink", "ciklam", "fuksij"],
];

const hexByName = new Map(
  colorNames.flatMap(([hex, ...names]) => names.map((name) => [name, hex])),
);

const shades = {
  light: ["light", "pale", "svetl"],
  dark: ["dark", "deep", "tamn"],
};

/**
 * The CSS colour that `text`, typed by a maker as a colour, is known to
 * name: a hex code, or a colour's name in English or Serbian, on its own or
 * described ("Cherry red", "svetlo plava 56"). Undefined for a name it
 * doesn't know, or for more than one colour ("Red / white").
 */
export function knownColor(text: string): string | undefined {
  const typed = plain(text);
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(typed)) return typed;
  if (/[/,;&+]|\s(and|i)\s/.test(typed)) return undefined;

  const words = typed
    // Serbian writes a shade together with its colour, or apart.
    .replace(/\b(svetlo|tamno)-?(?=[a-z])/g, "$1 ")
    .split(/[\s-]+/)
    // The number of a shade says nothing by itself.
    .filter((word) => word && !/\d/.test(word));
  const last = words.at(-1);
  if (!last) return undefined;
  const hex = named(words.slice(-2).join(" ")) ?? named(last);
  if (!hex) return undefined;

  const shaded = (names: string[]) =>
    words.slice(0, -1).some((word) => names.includes(stem(word)));
  if (shaded(shades.light)) return `color-mix(in oklab, ${hex}, white 45%)`;
  if (shaded(shades.dark)) return `color-mix(in oklab, ${hex}, black 35%)`;
  return hex;
}

/** Lower case, without diacritics. */
function plain(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replaceAll("đ", "dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function named(name: string): string | undefined {
  return hexByName.get(name) ?? hexByName.get(stem(name));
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
