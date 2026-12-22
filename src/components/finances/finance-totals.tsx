import { useFormatter, useTranslations } from "next-intl";

import { cardStyle } from "@/components/ui/styles";
import type { Currency } from "@/lib/currencies";
import { fromMinorUnits, moneyFormat } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { FinanceTotals as Totals } from "@/server/finances/reports";

/** A period's income, expenses and profit, each with what it is made of. */
export function FinanceTotals({
  totals,
  currency,
}: {
  totals: Totals;
  currency: Currency;
}) {
  const t = useTranslations("Finances.reports");
  const format = useFormatter();
  const money = (amount: number) =>
    format.number(fromMinorUnits(amount, currency), moneyFormat(currency));

  return (
    <dl className="grid gap-space-3 sm:grid-cols-2">
      {/* On its own row: an amount this large may be long. */}
      <div className={cn(tileStyle, "sm:col-span-2")}>
        <dt className="text-small text-ink-muted">{t("profit")}</dt>
        <dd className="font-display text-stat break-words">
          {format.number(fromMinorUnits(totals.profit, currency), {
            ...moneyFormat(currency),
            signDisplay: "exceptZero",
          })}
        </dd>
        <dd className="text-caption text-ink-muted">{t("profitHint")}</dd>
      </div>
      <Tile
        label={t("income")}
        total={money(totals.income)}
        parts={[
          [t("sales"), money(totals.sales)],
          [t("otherIncome"), money(totals.otherIncome)],
        ]}
      />
      <Tile
        label={t("expenses")}
        total={money(totals.expenses)}
        parts={[
          [t("materialPurchases"), money(totals.materialPurchases)],
          [t("otherExpenses"), money(totals.otherExpenses)],
        ]}
      />
    </dl>
  );
}

const tileStyle = cn(cardStyle, "flex min-w-0 flex-col gap-space-2 p-space-5");

function Tile({
  label,
  total,
  parts,
}: {
  label: string;
  total: string;
  parts: [string, string][];
}) {
  return (
    <div className={tileStyle}>
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd className="font-display text-title-md break-words">{total}</dd>
      <dd>
        <dl className="flex flex-col gap-space-1 border-t pt-space-2 text-small text-ink-muted">
          {parts.map(([name, amount]) => (
            <div
              key={name}
              className="flex flex-wrap justify-between gap-x-space-3"
            >
              <dt>{name}</dt>
              <dd className="tabular-nums">{amount}</dd>
            </div>
          ))}
        </dl>
      </dd>
    </div>
  );
}
