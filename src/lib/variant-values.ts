import type { CategoryField } from "@/server/inventory/categories";
import type { FieldErrors } from "@/server/result";

import type { FileKind } from "./files";
import { parseDecimal } from "./typed-numbers";

/** The kinds of file a variant's photo can be: only images. */
export const variantPhotoKinds = [
  "image",
] as const satisfies readonly FileKind[];

/** A variant's colour as stored, `#rrggbb` in lower case, or its refusal. */
export function normalizeColor(input: string): {
  normalized: string;
  fieldErrors: FieldErrors<"color-required" | "invalid-color">;
} {
  const normalized = input.trim().toLowerCase();
  const error = !normalized
    ? "color-required"
    : /^#[0-9a-f]{6}$/.test(normalized)
      ? undefined
      : "invalid-color";
  return { normalized, fieldErrors: error ? { color: error } : {} };
}

/**
 * A variant's field values, keyed by field id, as stored: trimmed, numbers
 * written with a decimal point, and blank values and unknown fields left out.
 * Number fields that don't hold a number are refused, each keyed by its
 * input's name (`field.<id>`).
 */
export function normalizeFieldValues(
  fields: CategoryField[],
  values: Record<string, string> = {},
): {
  normalized: Record<string, string>;
  fieldErrors: FieldErrors<"invalid-number">;
} {
  const normalized: Record<string, string> = {};
  const fieldErrors: FieldErrors<"invalid-number"> = {};
  for (const field of fields) {
    const value = values[field.id]?.trim();
    if (!value) continue;
    if (field.kind !== "number") {
      normalized[field.id] = value;
      continue;
    }
    const number = parseDecimal(value);
    if (number === undefined) {
      fieldErrors[`field.${field.id}`] = "invalid-number";
    } else {
      normalized[field.id] = String(number);
    }
  }
  return { normalized, fieldErrors };
}
