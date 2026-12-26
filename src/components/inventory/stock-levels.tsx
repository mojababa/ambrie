import { useTranslations } from "next-intl";

import type { ItemUnit } from "@/lib/units";
import type { Stock } from "@/server/ledger/stock";

/**
 * "Reserved: 2 skeins · Available: 3 skeins", with Available below 0 marked
 * as a shortfall.
 */
export function ReservedAndAvailable({
  stock,
  unit,
}: {
  stock: Pick<Stock, "reserved" | "available">;
  unit: ItemUnit;
}) {
  const t = useTranslations("Inventory");
  const quantity = (count: number) => t(`units.${unit}`, { count });
  return (
    <>
      {t("reserved", { quantity: quantity(stock.reserved) })}
      {" · "}
      <span className={stock.available < 0 ? "text-error" : undefined}>
        {t("available", { quantity: quantity(stock.available) })}
      </span>
    </>
  );
}
