"use client";

import Form from "next/form";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";

export type OfferSearchParams = { q: string; archived: boolean };

/**
 * The catalogue's search and filter, as a GET form: the URL holds them, so
 * a filtered view can be bookmarked.
 */
export function OfferFilters({ current }: { current: OfferSearchParams }) {
  const t = useTranslations("Offers");
  const filtered = current.q || current.archived;

  return (
    <Form
      action="/offers"
      role="search"
      className="flex flex-col gap-4 rounded-lg border p-4"
    >
      <SearchField
        label={t("search")}
        name="q"
        defaultValue={current.q}
        placeholder={t("searchPlaceholder")}
      />
      <label className="flex min-h-control items-center gap-2 text-body">
        <input
          type="checkbox"
          name="archived"
          value="1"
          defaultChecked={current.archived}
        />
        {t("showArchived")}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline">
          {t("filter")}
        </Button>
        {filtered && (
          <Link href="/offers" className={buttonVariants({ variant: "text" })}>
            {t("clearFilters")}
          </Link>
        )}
      </div>
    </Form>
  );
}
