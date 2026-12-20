"use client";

import Form from "next/form";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/filter-chips";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TransactionSearchParams } from "@/app/[locale]/(app)/finances/search-params";
import { transactionTypes } from "@/lib/transaction-types";

/**
 * The transaction list's filters, as a GET form: the URL holds them, so a
 * filtered view can be bookmarked and exported as it is.
 */
export function TransactionFilters({
  current,
  categories,
}: {
  current: TransactionSearchParams;
  categories: { id: string; name: string; archived: boolean }[];
}) {
  const t = useTranslations("Finances");
  const filtered = Object.values(current).some(Boolean);
  // The URL may change by a link, or by going back: inputs start over then.
  const inputsKey = JSON.stringify(current);

  return (
    <Form
      action="/finances/transactions"
      role="search"
      className="flex flex-col gap-4 rounded-lg border p-4"
    >
      <FilterChips
        label={t("filters.type")}
        name="type"
        value={current.type}
        options={[
          { value: "", label: t("filters.all") },
          ...transactionTypes.map((type) => ({
            value: type,
            label: t(`types.${type}`),
          })),
        ]}
      />
      <FilterChips
        label={t("filters.category")}
        name="category"
        value={current.category}
        options={[
          { value: "", label: t("filters.all") },
          ...categories.map(({ id, name, archived }) => ({
            value: id,
            label: archived ? t("filters.archivedCategory", { name }) : name,
          })),
        ]}
      />
      <div key={inputsKey} className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="transactions-from">{t("filters.from")}</Label>
          <Input
            id="transactions-from"
            type="date"
            name="from"
            defaultValue={current.from}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="transactions-to">{t("filters.to")}</Label>
          <Input
            id="transactions-to"
            type="date"
            name="to"
            defaultValue={current.to}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline">
          {t("filters.filter")}
        </Button>
        {filtered && (
          <Link
            href="/finances/transactions"
            className={buttonVariants({ variant: "text" })}
          >
            {t("filters.clear")}
          </Link>
        )}
      </div>
    </Form>
  );
}
