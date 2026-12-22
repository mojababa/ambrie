import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FinanceTotals } from "@/components/finances/finance-totals";
import { MonthlyChart } from "@/components/finances/monthly-chart";
import { OtherTransactionDialog } from "@/components/finances/other-transaction-dialog";
import { PeriodPicker } from "@/components/finances/period-picker";
import { ProjectMargins } from "@/components/finances/project-margins";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { startOfDay, today } from "@/lib/dates";
import { resolvePeriod } from "@/lib/periods";
import { getWorkspace } from "@/server/accounts/workspaces";
import { getFinanceReport } from "@/server/finances/reports";
import { requireWorkspaceContext } from "@/server/session";

import {
  firstValue,
  readPeriodSearchParams,
  type SearchParams,
} from "./search-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.finances");
  return { title: t("title") };
}

export default function FinancesPage({
  searchParams,
}: PageProps<"/[locale]/finances">) {
  const t = useTranslations("AppPages.finances");
  return (
    <main className="flex flex-col gap-space-6">
      <h1 className="text-title-lg">{t("title")}</h1>
      <Suspense fallback={<Loader />}>
        <Finances searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Finances({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [t, format, ctx] = await Promise.all([
    getTranslations("Finances"),
    getFormatter(),
    requireWorkspaceContext(),
  ]);
  const params = await searchParams;
  const period = resolvePeriod(
    readPeriodSearchParams((name) => firstValue(params, name)),
    today(),
  );
  const [workspace, report] = await Promise.all([
    getWorkspace(ctx),
    getFinanceReport(ctx, period),
  ]);
  // The transaction list and its export, narrowed to the period.
  const periodQuery = new URLSearchParams({
    from: period.from,
    to: period.to,
  }).toString();
  const days = format.dateTimeRange(
    startOfDay(period.from),
    startOfDay(period.to),
    { dateStyle: "medium", timeZone: "UTC" },
  );

  return (
    <>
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

      <PeriodPicker key={JSON.stringify(period)} current={period} />

      <section className="flex flex-col gap-space-4">
        <div className="flex flex-wrap items-center justify-between gap-space-3">
          <h2 className="text-title-md">{days}</h2>
          <div className="flex flex-wrap gap-space-3">
            <Link
              href={`/finances/transactions?${periodQuery}`}
              className={buttonVariants({ variant: "outline" })}
            >
              {t("reports.seeTransactions")}
            </Link>
            <a
              href={`/api/finances/export?${periodQuery}`}
              download
              title={t("reports.exportHint")}
              className={buttonVariants({ variant: "outline" })}
            >
              {t("exportCsv")}
            </a>
          </div>
        </div>
        <FinanceTotals totals={report.totals} currency={workspace.currency} />
        <p className="text-caption text-ink-muted">{t("reports.cashBasis")}</p>
      </section>

      <MonthlyChart months={report.months} currency={workspace.currency} />

      <section className="flex flex-col gap-space-4">
        <div className="flex flex-col gap-space-1">
          <h2 className="text-title-md">{t("reports.projects")}</h2>
          <p className="text-small text-ink-muted">
            {t("reports.projectsHint")}
          </p>
        </div>
        {report.projects.length ? (
          <ProjectMargins
            projects={report.projects}
            currency={workspace.currency}
          />
        ) : (
          <EmptyStateInline>{t("reports.noProjects")}</EmptyStateInline>
        )}
      </section>
    </>
  );
}
