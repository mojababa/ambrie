// What a pattern's edit page shows, which its address keeps.

/** The edit page's sections, in the order of their buttons. */
export const patternSections = [
  "calls-for",
  "gauge",
  "abbreviations",
  "parts",
  "finishing",
] as const;

export type PatternSection = (typeof patternSections)[number];

/** Where on the edit page a maker is. */
export type PatternEditPlace = {
  /** `section` in the address: Parts without one. */
  section: PatternSection;
  /** The id of the part asked for (`part`), or null for the first. */
  part: string | null;
};

/** Reads the section and part from the address's parameters. */
export function parsePatternEdit(params: {
  get: (name: string) => string | null;
}): PatternEditPlace {
  const section = params.get("section");
  return {
    section: patternSections.find((known) => known === section) ?? "parts",
    part: params.get("part") || null,
  };
}

/** The address of `place` on the pattern's edit page. */
export function patternEditHref(
  patternId: string,
  { section, part }: PatternEditPlace,
): string {
  const params = new URLSearchParams();
  if (section !== "parts") params.set("section", section);
  if (part) params.set("part", part);
  const query = params.toString();
  return `/patterns/${patternId}/edit${query && `?${query}`}`;
}

/**
 * The part of `parts` to open when the address asks for `asked`: the first
 * without one. When the one asked for is gone, the one that was open
 * (`last`, which was at `index`) stays or, gone too, gives way to the part
 * now in its place.
 */
export function openPart<P extends { id: string }>(
  parts: P[],
  asked: string | null,
  last?: { id: string; index: number },
): P | undefined {
  if (!asked) return parts[0];
  const byId = (id?: string) => parts.find((part) => part.id === id);
  return (
    byId(asked) ??
    byId(last?.id) ??
    parts[Math.min(last?.index ?? 0, parts.length - 1)]
  );
}
