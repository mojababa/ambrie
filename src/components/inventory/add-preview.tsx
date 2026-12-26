import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { eyebrowStyle } from "@/components/ui/styles";
import type { Locale } from "@/i18n/config";
import { lowStockOf } from "@/lib/low-stock";
import type { ItemMeasure } from "@/lib/materials";
import { fromDecimal, parseAmount } from "@/lib/typed-numbers";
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
  measure,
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
  /** The item's, or the one typed for a new one. */
  measure: ItemMeasure;
  /** The one picked, if any. */
  photo?: File;
  className?: string;
}) {
  const t = useTranslations("Inventory.adding");
  const locale = useLocale() as Locale;
  const titleId = useId();

  const { gramsPerSkein } = measure;
  const amount = (quantity: string, grams?: string) =>
    fromDecimal(
      parseAmount({ quantity, grams }, { gramsPerSkein, typedIn: locale })
        .quantity ?? null,
    );
  const onHand =
    amount(
      value("quantity"),
      // Typed grams are kept while their input is gone.
      gramsPerSkein === null ? undefined : value("quantityGrams"),
    ) ?? 0;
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
      own: amount(value("lowStockThreshold")),
      categoryDefault: category?.defaultLowStockThreshold ?? null,
    }),
    item: {
      id: "",
      name: item?.name ?? (value("name").trim() || t("previewName")),
      unit: measure.unit,
      gramsPerSkein,
      metersPerSkein: measure.metersPerSkein,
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
      <h2 id={titleId} className={eyebrowStyle}>
        {t("preview")}
      </h2>
      <div className="w-full max-w-sm lg:max-w-none">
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
