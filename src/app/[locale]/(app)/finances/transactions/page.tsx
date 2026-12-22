import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { OtherTransactionDialog } from "@/components/finances/other-transaction-dialog";
import { TransactionFilters } from "@/components/finances/transaction-filters";
import { TransactionList } from "@/components/finances/transaction-list";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { getWorkspace } from "@/server/accounts/workspaces";
import { listTransactions } from "@/server/finances/transactions";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

import {
  firstValue,
  readTransactionSearchParams,
  transactionFilters,
  type SearchParams,
} from "../search-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Finances");
  return { title: t("transactions") };
}

export default function TransactionsPage({
  searchParams,
}: PageProps<"/[locale]/finances/transactions">) {
  const t = useTranslations("Finances");
  return (
    <main className="flex flex-col gap-space-6">
      <BackLink href="/finances">{t("backToFinances")}</BackLink>
      <h1 className="text-title-lg">{t("transactions")}</h1>
      <Suspense fallback={<Loader />}>
        <Transactions searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Transactions({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [t, ctx] = await Promise.all([
    getTranslations("Finances"),
    requireWorkspaceContext(),
  ]);
  const params = await searchParams;
  const current = readTransactionSearchParams((name) =>
    firstValue(params, name),
  );
  const [workspace, transactions, active, archived] = await Promise.all([
    getWorkspace(ctx),
    listTransactions(ctx, transactionFilters(current)),
    listCategories(ctx),
    listCategories(ctx, { archived: true }),
  ]);
  const filtered = Object.values(current).some(Boolean);
  const exportQuery = new URLSearchParams(
    Object.entries(current).filter(([, value]) => value),
  ).toString();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <div className="flex flex-wrap gap-space-3">
          <OtherTransactionDialog
            target={{ record: "other_expense" }}
            currency={workspace.currency}
            label={t("addExpense")}
            variant="default"
          />
          <OtherTransactionDialog
            target={{ record: "other_income" }}
            currency={workspace.currency}
            label={t("addIncome")}
          />
        </div>
        <a
          href={`/api/finances/export${exportQuery && `?${exportQuery}`}`}
          download
          title={t("exportHint")}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("exportCsv")}
        </a>
      </div>

      <section className="flex flex-col gap-space-4">
        <TransactionFilters
          current={current}
          // History refers to archived categories too.
          categories={[...active, ...archived].sort((a, b) =>
            a.name.localeCompare(b.name),
          )}
        />
        {transactions.length ? (
          <TransactionList
            transactions={transactions}
            currency={workspace.currency}
          />
        ) : (
          <EmptyStateInline>
            {filtered ? t("noMatches") : t("empty")}
          </EmptyStateInline>
        )}
      </section>
    </>
  );
}
