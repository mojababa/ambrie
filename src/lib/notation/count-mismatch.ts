import type { ParsedRow } from "./crochet";

/** The stitches a row adds up to, and the different count expected of it. */
export type CountMismatch = { parsed: number; expected: number };

/**
 * The stitches `row` adds up to and the `expected` count, when the row was
 * read as stitches and they differ.
 */
export function countMismatch(
  row: ParsedRow,
  expected: number | null,
): CountMismatch | null {
  if (row.status !== "parsed" || expected === null) return null;
  if (row.stitchCount === expected) return null;
  return { parsed: row.stitchCount, expected };
}
