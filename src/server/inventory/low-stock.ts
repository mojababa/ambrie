import type { Locale } from "@/i18n/config";
import { maxQuantity, parseQuantity } from "@/lib/typed-numbers";
import { err, ok, type Result } from "@/server/result";

/**
 * The threshold typed in `input`, as stored: null when blank (none), else
 * a quantity of 0 or more.
 */
export function parseThreshold(
  input: string | undefined,
  typedIn?: Locale,
): Result<string | null, "invalid-threshold"> {
  if (!input?.trim()) return ok(null);
  const threshold = parseQuantity(input, typedIn);
  if (
    threshold === undefined ||
    Number(threshold) < 0 ||
    Number(threshold) >= maxQuantity
  ) {
    return err("invalid-threshold");
  }
  return ok(threshold);
}
