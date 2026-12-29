import type { FileKind } from "./files";

/** How hard a pattern is to make, on the Craft Yarn Council's scale. */
export const patternDifficulties = [
  "beginner",
  "easy",
  "intermediate",
  "experienced",
] as const;

export type PatternDifficulty = (typeof patternDifficulties)[number];

export function isPatternDifficulty(
  value: unknown,
): value is PatternDifficulty {
  return (patternDifficulties as readonly unknown[]).includes(value);
}

/**
 * The kinds of content a pattern can hold, which the pattern list filters
 * by, in the order they are listed.
 */
export const patternContentTypes = ["rows", "pdf", "link"] as const;

export type PatternContentType = (typeof patternContentTypes)[number];

export function isPatternContentType(
  value: unknown,
): value is PatternContentType {
  return (patternContentTypes as readonly unknown[]).includes(value);
}

/**
 * The views of the pattern list, in the order of their buttons: "Ready to
 * make" holds the tested patterns, and "In the making" the rest.
 */
export const patternViews = ["ready", "making"] as const;

export type PatternView = (typeof patternViews)[number];

/** What a pattern says in free text, each saved on its own. */
export const patternTexts = [
  "overview",
  "gauge",
  "abbreviations",
  "finishing",
] as const;

export type PatternText = (typeof patternTexts)[number];

/** A free text as typed, but for blank lines around it. */
export const trimText = (text: string) => text.replace(/^\s*\n|\s+$/g, "");

/**
 * Whether anything of a pattern is written here: what it calls for, a text to
 * follow, or a row. Its notes are about the pattern, not part of it, and a
 * part without rows says nothing yet.
 */
export function isWritten(
  pattern: Record<Exclude<PatternText, "overview">, string>,
  slots: readonly unknown[],
  parts: { rows: readonly unknown[] }[],
): boolean {
  return (
    slots.length > 0 ||
    pattern.gauge !== "" ||
    pattern.abbreviations !== "" ||
    pattern.finishing !== "" ||
    parts.some((part) => part.rows.length > 0)
  );
}

/** What every row of `parts` says to do, in order. */
export function instructionsOf(
  parts: { rows: { instruction: string }[] }[],
): string[] {
  return parts.flatMap((part) => part.rows.map((row) => row.instruction));
}

/** The kinds of file a pattern can have attached. */
export const patternAttachmentKinds = [
  "pdf",
  "image",
] as const satisfies readonly FileKind[];

/** Estimated hours are kept to this many decimals, e.g. 2.5 or 0.25 hours. */
export const hoursDigits = 2;
