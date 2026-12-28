import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { EmptyStateInline } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { linkStyle } from "@/components/ui/styles";
import { startOfDay } from "@/lib/dates";
import { minorUnitDigits, type Currency } from "@/lib/currencies";
import type { ItemMeasure } from "@/lib/materials";
import { editableNumber, fromMinorUnits, moneyFormat } from "@/lib/money";
import { isFromProject, type StockType } from "@/lib/transaction-types";
import { quantityDigits } from "@/lib/units";
import type { Variant } from "@/server/inventory/items";
import type { Transaction } from "@/server/ledger/transactions";

import { LowStockBadge } from "./low-stock-badge";
import { LowStockThreshold } from "./low-stock-threshold";
import { SkeinDots, SkeinTotals } from "./skein-amounts";
import { StockDialog, type EditableTransaction } from "./stock-dialog";
import { useFormatAmount, type AmountMeasure } from "./use-format-amount";

/**
 * What's left of a variant: On hand, Reserved, Available and average cost,
 * with Restock, Correct count and its low-stock alert while it takes new
 * stock (`active`).
 */
export function WhatsLeft({
  variant,
  measure,
  currency,
  categoryDefault,
  active,
  className,
}: {
  variant: Variant;
  /** Its item's. */
  measure: ItemMeasure;
  currency: Currency;
  /** The low-stock threshold of its category's variants by default. */
  categoryDefault: number | null;
  active: boolean;
  className?: string;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  const formatAmount = useFormatAmount();
  const quantity = (count: number) => formatAmount(count, measure);
  const { unit, gramsPerSkein } = measure;
  const cost = variant.averageUnitCost;
  const record = {
    variantId: variant.id,
    onHand: variant.onHand,
    gramsPerSkein,
  };

  return (
    <Panel title={t("stock.title")} className={className}>
      <dl className="flex flex-col gap-space-2">
        <div className="flex flex-col gap-space-1 pb-space-1">
          <dt className="text-small text-ink-muted">{t("stock.onHand")}</dt>
          <dd className="flex flex-wrap items-center gap-space-3">
            <span className="font-display text-stat">
              {quantity(variant.onHand)}
            </span>
            {variant.lowStock && <LowStockBadge />}
          </dd>
          <dd className="flex flex-col gap-space-2 empty:hidden">
            <SkeinTotals skeins={variant.onHand} measure={measure} />
            <SkeinDots
              skeins={variant.onHand}
              measure={measure}
              color={variant.color}
              size="large"
            />
          </dd>
        </div>
        <Figure term={t("stock.reserved")}>{quantity(variant.reserved)}</Figure>
        <Figure term={t("stock.available")}>
          <span className={variant.available < 0 ? "text-error" : undefined}>
            {quantity(variant.available)}
          </span>
        </Figure>
        <Figure term={t("stock.averageCost")}>
          {cost === null
            ? t("stock.noCost")
            : t(`perUnit.${unit}`, {
                cost: format.number(
                  fromMinorUnits(cost, currency),
                  moneyFormat(currency),
                ),
              })}
        </Figure>
      </dl>
      {active ? (
        <>
          <div className="flex flex-wrap gap-space-3">
            <StockDialog
              target={{ record: "purchase", ...record }}
              unit={unit}
              currency={currency}
              label={t("stock.restock")}
              variant="default"
            />
            <StockDialog
              target={{ record: "adjustment", ...record }}
              unit={unit}
              currency={currency}
              label={t("stock.adjust")}
            />
          </div>
          <div className="mt-space-1 flex flex-col gap-space-3 border-t pt-space-4">
            <h3 className="text-label">{t("threshold.title")}</h3>
            <LowStockThreshold
              variant={variant}
              measure={measure}
              categoryDefault={categoryDefault}
            />
          </div>
        </>
      ) : (
        <Notice tone="calm">{t("stock.archivedNotice")}</Notice>
      )}
    </Panel>
  );
}

/** A figure beside On hand: its name, and how much. */
function Figure({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-space-3 border-t pt-space-2">
      <dt className="text-small text-ink-muted">{term}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

/** A variant's stock history, with the entries that can be edited. */
export function StockHistory({
  history,
  measure,
  currency,
  className,
}: {
  history: Transaction[];
  /** The variant's item's. */
  measure: AmountMeasure;
  currency: Currency;
  className?: string;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  return (
    <Panel title={t("stock.history")} className={className}>
      {history.length ? (
        <ul className="flex flex-col divide-y border-t">
          {history.map((transaction) => (
            <HistoryEntry
              key={transaction.id}
              transaction={transaction}
              measure={measure}
              currency={currency}
              editable={
                // A project changes what it recorded, by moving.
                isFromProject(transaction.type)
                  ? null
                  : toEditable(
                      { ...transaction, type: transaction.type },
                      currency,
                      locale,
                    )
              }
            />
          ))}
        </ul>
      ) : (
        <EmptyStateInline>{t("stock.noHistory")}</EmptyStateInline>
      )}
    </Panel>
  );
}

function HistoryEntry({
  transaction,
  measure,
  currency,
  editable,
}: {
  transaction: Transaction;
  measure: AmountMeasure;
  currency: Currency;
  /** Null for one a project recorded, which isn't edited here. */
  editable: EditableTransaction | null;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  const formatAmount = useFormatAmount();
  const { quantity, amount } = transaction;
  return (
    <li className="flex flex-wrap items-start justify-between gap-space-2 py-space-3 last:pb-0">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 break-words">
        <span>
          <span className="font-medium">
            {t(`stock.types.${transaction.type}`)}
          </span>{" "}
          {quantity < 0
            ? t("stock.removed", {
                // "−1 skein + 14 g" would read as adding the grams.
                quantity: t(`units.${measure.unit}`, { count: -quantity }),
              })
            : t("stock.added", { quantity: formatAmount(quantity, measure) })}
          {amount !== null && (
            <>
              {" · "}
              {format.number(
                fromMinorUnits(amount, currency),
                moneyFormat(currency),
              )}
            </>
          )}
          {transaction.type === "purchase" && amount === null && (
            <span className="text-ink-muted">
              {" · "}
              {t("stock.noPrice")}
            </span>
          )}
        </span>
        <span className="text-caption text-ink-muted">
          {format.dateTime(startOfDay(transaction.date), {
            dateStyle: "medium",
            timeZone: "UTC",
          })}
          {transaction.note && ` · ${transaction.note}`}
        </span>
        {isFromProject(transaction.type) && (
          <span className="text-caption text-ink-muted">
            {transaction.project ? (
              <Link
                href={`/projects/${transaction.project.id}`}
                className={linkStyle}
              >
                {t("stock.usedFor", { project: transaction.project.name })}
              </Link>
            ) : (
              t("stock.usedForDeleted")
            )}
          </span>
        )}
      </div>
      {editable && (
        <StockDialog
          target={{ edit: editable }}
          unit={measure.unit}
          currency={currency}
          label={t("stock.edit")}
          variant="text"
        />
      )}
    </li>
  );
}

/** What the edit form starts from: numbers as typed in `locale`. */
export function toEditable(
  transaction: Omit<Transaction, "type" | "project"> & { type: StockType },
  currency: Currency,
  locale: string,
): EditableTransaction {
  const digits = minorUnitDigits(currency);
  return {
    id: transaction.id,
    type: transaction.type,
    quantity: editableNumber(Math.abs(transaction.quantity), locale, {
      max: quantityDigits,
    }),
    removed: transaction.quantity < 0,
    totalPrice:
      transaction.amount === null
        ? null
        : editableNumber(fromMinorUnits(transaction.amount, currency), locale, {
            min: digits,
            max: digits,
          }),
    date: transaction.date,
    note: transaction.note ?? "",
  };
}
