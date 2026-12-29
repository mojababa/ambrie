// The abbreviations a pattern's rows use, for a list saying what each means.

import {
  crochetLoops,
  crochetStitches,
  loopLabels,
  parseCrochetRow,
  stitchLabel,
  type CrochetStitch,
  type Loop,
} from "./crochet";
import type { Terminology } from "./terminology";

/** An abbreviation as rows write it (`label`), and what it stands for. */
export type Abbreviation =
  | {
      kind: "stitch";
      label: string;
      stitch: CrochetStitch;
      /** For an increase or decrease of a named stitch, that stitch. */
      base?: CrochetStitch;
    }
  | { kind: "loop"; label: string; loop: Loop };

/**
 * Each stitch and loop the rows with these `instructions` use, once: the
 * stitches, then the loops, whatever order the rows use them in. Read in
 * `terminology`, and abbreviated in `shownIn`. A row that can't be read as
 * stitches adds nothing.
 */
export function abbreviationsIn(
  instructions: string[],
  terminology: Terminology,
  shownIn: Terminology = terminology,
): Abbreviation[] {
  const used = new Set<string>();
  for (const instruction of instructions) {
    const row = parseCrochetRow(instruction, terminology);
    if (row.status !== "parsed") continue;
    for (const token of row.tokens) {
      used.add(stitchLabel(token, shownIn));
      if (token.loop) used.add(loopLabels[token.loop]);
    }
  }

  const stitches = crochetStitches.flatMap((stitch) =>
    // An increase of a named stitch goes after a plain one.
    [undefined, ...crochetStitches].map((base) => ({
      kind: "stitch" as const,
      label: stitchLabel({ stitch, base }, shownIn),
      stitch,
      base,
    })),
  );
  const loops = crochetLoops.map((loop) => ({
    kind: "loop" as const,
    label: loopLabels[loop],
    loop,
  }));
  return [...stitches, ...loops].filter(({ label }) => used.has(label));
}
