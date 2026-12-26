import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import type { Locale } from "@/i18n/config";
import { lowStockOf } from "@/lib/low-stock";
import { parseDecimal, parseQuantity } from "@/lib/typed-numbers";
import type { ItemUnit } from "@/lib/units";
import { cn } from "@/lib/utils";
import { normalizeColor, normalizeFieldValues } from "@/lib/variant-values";
import type { ItemToAddTo } from "@/server/inventory/adding";
import type { BrowsedVariant } from "@/server/inventory/browse";
import type { Category } from "@/server/inventory/categories";

import { VariantCard } from "./variant-card";

/**
 * The card that what is typed in the form for adding will get in the
 * inventory. What can't be read yet, like half a number, isn't there.
 */
export function AddPreview({
  value,
  fieldValues,
  category,
  item,
  unit,
  photo,
  className,
}: {
  /** What is typed in an input, by name; "" for nothing. */
  value: (name: string) => string;
  /** By field id. */
  fieldValues?: Record<string, string>;
  /** The one chosen, if any. */
  category?: Category;
  /** The one the maker has that it's a variant of, if any. */
  item?: ItemToAddTo;
  unit: ItemUnit;
  /** The one picked, if any. */
  photo?: File;
  className?: string;
}) {
  const t = useTranslations("Inventory.adding");
  const locale = useLocale() as Locale;
  const titleId = useId();

  const quantity = (name: string) => {
    const typed = Number(parseQuantity(value(name), locale) ?? NaN);
    return typed >= 0 ? typed : null;
  };
  const size = (name: string) => {
    const typed = parseDecimal(value(name)) ?? 0;
    return typed > 0 ? typed : null;
  };
  const onHand = quantity("quantity") ?? 0;
  const { normalized: color, fieldErrors } = normalizeColor(value("color"));
  const name = value("variantName").trim();
  const variant: BrowsedVariant = {
    id: "",
    name,
    color: fieldErrors.color ? "var(--surface-track)" : color,
    photoId: null,
    fieldValues: normalizeFieldValues(category?.fields ?? [], fieldValues)
      .normalized,
    notes: "",
    archived: false,
    onHand,
    reserved: 0,
    available: onHand,
    averageUnitCost: null,
    ...lowStockOf(onHand, {
      own: quantity("lowStockThreshold"),
      categoryDefault: category?.defaultLowStockThreshold ?? null,
    }),
    item: {
      id: "",
      name: item?.name ?? (value("name").trim() || t("previewName")),
      unit,
      gramsPerSkein: item ? item.gramsPerSkein : size("gramsPerSkein"),
      metersPerSkein: item ? item.metersPerSkein : size("metersPerSkein"),
      archived: false,
      // Another variant of a item always has a name.
      hasVariations: Boolean(name || item),
    },
    category: {
      id: category?.id ?? "",
      name: category?.name ?? "",
      placeholder: category?.placeholder ?? null,
      archived: false,
    },
    reservations: [],
  };

  return (
    <aside
      aria-labelledby={titleId}
      className={cn("flex min-w-0 flex-col gap-space-3", className)}
    >
      <h2 id={titleId} className="text-title-sm">
        {t("preview")}
      </h2>
      <div className="w-full max-w-sm">
        <VariantCard
          variant={variant}
          fields={category?.fields ?? []}
          preview
          pickedPhoto={photo}
        />
      </div>
    </aside>
  );
}
