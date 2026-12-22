import { useTranslations } from "next-intl";

import { Pill } from "@/components/ui/pill";

/** "Running low", marking a variant at or below its low-stock threshold. */
export function LowStockBadge() {
  const t = useTranslations("Inventory");
  return <Pill tone="low">{t("lowStock")}</Pill>;
}
