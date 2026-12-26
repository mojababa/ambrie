import { useTranslations } from "next-intl";

import type { ItemMeasure } from "@/lib/materials";
import { toSkeinParts } from "@/lib/skeins";

/** What an amount of a material is written by. */
export type AmountMeasure = Pick<ItemMeasure, "unit" | "gramsPerSkein">;

/**
 * Writes an amount of a material: "3 pieces", or with known grams per skein
 * full skeins and the grams of a part one, "1 skein + 64 g".
 */
export function useAmount() {
  const t = useTranslations("Inventory");
  return (count: number, { unit, gramsPerSkein }: AmountMeasure): string => {
    const parts =
      unit === "skein" && gramsPerSkein !== null
        ? toSkeinParts(count, gramsPerSkein)
        : null;
    if (!parts) return t(`units.${unit}`, { count });
    const { skeins, grams } = parts;
    if (!grams) return t("units.skein", { count: skeins });
    if (!skeins) return t("skeinTotals.grams", { grams });
    return t("skeinParts", { skeins, grams });
  };
}
