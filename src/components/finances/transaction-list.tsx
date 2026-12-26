import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";

import { StockDialog } from "@/components/inventory/stock-dialog";
import { toEditable } from "@/components/inventory/variant-stock";
import { linkStyle, listStyle } from "@/components/ui/styles";
import { startOfDay } from "@/lib/dates";
import { minorUnitDigits, type Currency } from "@/lib/currencies";
import { editableNumber, fromMinorUnits, moneyFormat } from "@/lib/money";
import type { ListedTransaction } from "@/server/finances/transactions";
import { isFromProject, isOther } from "@/lib/transaction-types";

import { OtherTransactionDialog } from "./other-transaction-dialog";

/** The workspace's transactions, each with its edit button. */
export function TransactionList({
  transactions,
  currency,
}: {
  transactions: ListedTransaction[];
  currency: Currency;
}) {
  return (
    <ul className={listStyle}>
      {transactions.map((transaction) => (
        <TransactionEntry
          key={transaction.id}
          transaction={transaction}
          currency={currency}
        />
      ))}
    </ul>
  );
}

function TransactionEntry({
  transaction,
  currency,
}: {
  transaction: ListedTransaction;
  currency: Currency;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const { stock, quantity, amount, project, buyer, note } = transaction;
  const date = format.dateTime(startOfDay(transaction.date), {
    dateStyle: "medium",
    timeZone: "UTC",
  });

  return (
    <li className="flex flex-wrap items-start justify-between gap-space-2 px-space-4 py-space-3">
      <div className="flex min-w-0 flex-1 basis-32 flex-col gap-0.5 break-words">
        <span>
          <span className="font-medium">
            {t(`Finances.types.${transaction.type}`)}
          </span>
          {stock && (
            <>
              {" · "}
              <Link
                href={`/inventory/variants/${stock.variantId}`}
                className={linkStyle}
              >
                {stock.itemName}
                {stock.variantName && ` · ${stock.variantName}`}
              </Link>
            </>
          )}
          {project && (
            <>
              {" · "}
              <Link href={`/projects/${project.id}`} className={linkStyle}>
                {project.name}
              </Link>
            </>
          )}
        </span>
        {stock && quantity !== null && (
          <span className="text-small">
            {t(
              quantity < 0
                ? "Inventory.stock.removed"
                : "Inventory.stock.added",
              {
                quantity: t(`Inventory.units.${stock.unit}`, {
                  count: Math.abs(quantity),
                }),
              },
            )}
          </span>
        )}
        <span className="text-caption text-ink-muted">
          {date}
          {stock && ` · ${stock.categoryName}`}
          {buyer && ` · ${t("Finances.boughtBy", { buyer })}`}
          {note && ` · ${note}`}
        </span>
      </div>
      <div className="flex min-h-control items-center gap-space-3">
        {amount !== null && (
          <span className="font-medium tabular-nums">
            {format.number(fromMinorUnits(amount, currency), {
              ...moneyFormat(currency),
              signDisplay: "exceptZero",
            })}
          </span>
        )}
        {transaction.type === "purchase" && amount === null && (
          <span className="text-small text-ink-muted">
            {t("Inventory.stock.noPrice")}
          </span>
        )}
        <EditTransaction transaction={transaction} currency={currency} />
      </div>
    </li>
  );
}

/** The dialog that edits or deletes the transaction, for its type. */
function EditTransaction({
  transaction,
  currency,
}: {
  transaction: ListedTransaction;
  currency: Currency;
}) {
  const t = useTranslations("Finances");
  const locale = useLocale();
  const { type, stock, quantity, amount } = transaction;

  if (isOther(type)) {
    const digits = minorUnitDigits(currency);
    return (
      <OtherTransactionDialog
        target={{
          edit: {
            id: transaction.id,
            type,
            amount: editableNumber(
              fromMinorUnits(Math.abs(amount ?? 0), currency),
              locale,
              { min: digits, max: digits },
            ),
            date: transaction.date,
            note: transaction.note ?? "",
          },
        }}
        currency={currency}
        label={t("edit")}
        variant="text"
      />
    );
  }
  // A project changes what it recorded, by moving.
  if (isFromProject(type) || !stock || quantity === null) return null;
  return (
    <StockDialog
      target={{
        edit: toEditable(
          {
            id: transaction.id,
            type,
            quantity,
            // What was paid, as the variant's history holds it.
            amount: amount === null ? null : Math.abs(amount),
            date: transaction.date,
            note: transaction.note,
          },
          currency,
          locale,
        ),
      }}
      unit={stock.unit}
      currency={currency}
      label={t("edit")}
      variant="text"
    />
  );
}
