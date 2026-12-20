"use client";

import Form from "next/form";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/filter-chips";
import { SearchField } from "@/components/ui/search-field";
import { patternContentTypes } from "@/lib/patterns";

export type PatternSearchParams = {
  q: string;
  /** A kind of content patterns must hold (`content` in the URL). */
  content: string;
  archived: boolean;
};

/**
 * The pattern list's search and filters, as a GET form: the URL holds them,
 * so a filtered view can be bookmarked.
 */
export function PatternFilters({ current }: { current: PatternSearchParams }) {
  const t = useTranslations("Patterns");
  const filtered = current.q || current.content || current.archived;
  // The URL may change by a link, or by going back: inputs start over then.
  const inputsKey = JSON.stringify(current);

  return (
    <Form
      action="/patterns"
      role="search"
      className="flex flex-col gap-4 rounded-lg border p-4"
    >
      <SearchField
        key={inputsKey}
        label={t("search")}
        name="q"
        defaultValue={current.q}
        placeholder={t("searchPlaceholder")}
      />
      <FilterChips
        label={t("content")}
        name="content"
        value={current.content}
        options={[
          { value: "", label: t("all") },
          ...patternContentTypes.map((type) => ({
            value: type,
            label: t(`contentTypes.${type}`),
          })),
        ]}
      />
      <label className="flex min-h-control items-center gap-2 text-body">
        <input
          key={inputsKey}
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
          <Link
            href="/patterns"
            className={buttonVariants({ variant: "text" })}
          >
            {t("clearFilters")}
          </Link>
        )}
      </div>
    </Form>
  );
}
