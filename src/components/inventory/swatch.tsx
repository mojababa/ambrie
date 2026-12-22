import { variantColor } from "@/lib/colors";
import { cn } from "@/lib/utils";
import type { CategoryField } from "@/server/inventory/categories";
import type { Variant } from "@/server/inventory/items";

/**
 * A variant's own colour, where one is known, or else nothing. Decoration:
 * the variant's name and details say the colour. The faint ink border keeps
 * a pale yarn visible on the card.
 */
export function Swatch({
  fields,
  variant,
  className,
}: {
  /** Its category's. */
  fields: CategoryField[];
  variant: Pick<Variant, "name" | "fieldValues">;
  className?: string;
}) {
  const color = variantColor(fields, variant);
  if (!color) return null;
  return (
    <span
      aria-hidden
      data-slot="swatch"
      className={cn(
        "block size-6 shrink-0 rounded-sm border border-ink/12",
        className,
      )}
      style={{ backgroundColor: color }}
    />
  );
}
