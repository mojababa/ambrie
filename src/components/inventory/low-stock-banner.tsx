import { Bell } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

import type { LowStockNames } from "./variant-name";

/**
 * Says what's running low in the whole inventory, whatever is shown of it,
 * and leads to seeing just that and to restocking it.
 */
export function LowStockBanner({
  low: { names, more },
  filterOn,
  onToggle,
}: {
  /** At least one. */
  low: LowStockNames;
  /** Whether the Running low filter is on. */
  filterOn: boolean;
  /** Turns it on to show only that, or off to show everything again. */
  onToggle: () => void;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  const textId = useId();
  const count = names.length + more;
  return (
    <Notice
      tone="low"
      icon={Bell}
      className="pb-space-2 sm:items-center sm:pt-space-2"
    >
      <div className="flex flex-col gap-x-space-4 gap-y-space-1 sm:flex-row sm:items-center">
        <p id={textId} className="min-w-0 flex-1 break-words">
          {t("lowBanner.text", {
            count,
            names: format.list(
              more ? [...names, t("lowBanner.more", { count: more })] : names,
            ),
          })}
        </p>
        <div className="flex flex-wrap items-center gap-x-space-4">
          <Button
            variant="text"
            onClick={onToggle}
            className="text-ink underline underline-offset-4"
          >
            {filterOn ? t("restock.showAll") : t("lowBanner.show", { count })}
          </Button>
          <Link
            href="/inventory/restock?low=1"
            // Unlike the page's own Restock, it's for these alone.
            aria-describedby={textId}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("stock.restock")}
          </Link>
        </div>
      </div>
    </Notice>
  );
}
