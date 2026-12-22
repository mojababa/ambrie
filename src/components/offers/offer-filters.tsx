"use client";

import Form from "next/form";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { cardStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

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
      className={cn(cardStyle, "flex flex-col gap-space-4 p-space-4")}
    >
      <SearchField
        label={t("search")}
        name="q"
        defaultValue={current.q}
        placeholder={t("searchPlaceholder")}
      />
      <label className="flex min-h-control items-center gap-space-2 text-body">
        <input
          type="checkbox"
          name="archived"
          value="1"
          defaultChecked={current.archived}
        />
        {t("showArchived")}
      </label>
      <div className="flex flex-wrap items-center gap-space-3">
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
