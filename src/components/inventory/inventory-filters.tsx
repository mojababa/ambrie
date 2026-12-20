"use client";

import Form from "next/form";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/filter-chips";
import { SearchField } from "@/components/ui/search-field";
import type { CategoryField } from "@/server/inventory/categories";

export type InventorySearchParams = {
  q: string;
  category: string;
  /** Wanted field values by field id (`f.<id>` in the URL). */
  fieldValues: Record<string, string>;
  archived: boolean;
  /** Only variants running low (`low=1` in the URL). */
  lowStock: boolean;
};

/**
 * The inventory's search and filters, as a GET form: the URL holds them, so
 * a filtered view can be bookmarked. Picking a category reloads with its
 * field filters.
 */
export function InventoryFilters({
  current,
  categories,
  fields,
  options,
}: {
  current: InventorySearchParams;
  categories: { id: string; name: string }[];
  /** The chosen category's fields. */
  fields: CategoryField[];
  /** The values to offer per field id. */
  options: Record<string, string[]>;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  const filtered =
    current.q ||
    current.category ||
    current.archived ||
    current.lowStock ||
    Object.values(current.fieldValues).some(Boolean);
  // The URL may change by a link, or by going back: inputs start over then.
  const inputsKey = JSON.stringify(current);
  // A field no item has a value for yet can't narrow the list.
  const usedFields = fields.filter((field) => options[field.id]?.length);

  return (
    <Form
      action="/inventory"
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
        label={t("category")}
        name="category"
        value={current.category}
        options={[
          { value: "", label: t("all") },
          ...categories.map(({ id, name }) => ({ value: id, label: name })),
        ]}
      />
      {usedFields.map((field) => (
        <FilterChips
          key={field.id}
          label={field.name}
          name={`f.${field.id}`}
          value={current.fieldValues[field.id] ?? ""}
          options={[
            { value: "", label: t("all") },
            ...options[field.id].map((value) => ({
              value,
              label:
                field.kind === "number" ? format.number(Number(value)) : value,
            })),
          ]}
        />
      ))}
      <label className="flex min-h-control items-center gap-2 text-body">
        <input
          key={inputsKey}
          type="checkbox"
          name="low"
          value="1"
          defaultChecked={current.lowStock}
        />
        {t("lowStockOnly")}
      </label>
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
            href="/inventory"
            className={buttonVariants({ variant: "text" })}
          >
            {t("clearFilters")}
          </Link>
        )}
      </div>
    </Form>
  );
}
