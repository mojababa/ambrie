"use client";

import { useFormatter, useTranslations } from "next-intl";

import { oneChoice, severalChoices } from "@/components/filters/filter-groups";
import { ListFilters } from "@/components/filters/list-filters";
import { useListSearch } from "@/components/filters/use-list-search";
import {
  inCategory,
  inventoryHref,
  noFilters,
  type InventorySearch,
} from "@/lib/inventory-search";
import type { FieldValueCount } from "@/server/inventory/browse";
import type { Category, CategoryField } from "@/server/inventory/categories";

import { LowStockBanner } from "./low-stock-banner";
import type { LowStockNames } from "./variant-name";

/**
 * What's running low, and the inventory's search and filters: by category,
 * by the values of the chosen category's fields, by what's running low and
 * by what's archived.
 */
export function InventoryFilters({
  current,
  categories,
  counts,
  shownCount,
  low,
}: {
  /** What the address asks for. */
  current: InventorySearch;
  /** Every category, archived ones included. */
  categories: Pick<Category, "id" | "name" | "archived" | "fields">[];
  /** The values in use of the chosen category's fields, by field id. */
  counts: Record<string, FieldValueCount[]>;
  /** How many variants match. */
  shownCount: number;
  /** What's running low in the whole inventory. */
  low: LowStockNames;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  const search = useListSearch({ current, noFilters, hrefOf: inventoryHref });
  const { asked, change } = search;

  const category = categories.find(({ id }) => id === asked.category);
  const valueLabel = (field: CategoryField, value: string) =>
    field.kind === "number" && Number.isFinite(Number(value))
      ? format.number(Number(value))
      : value;

  const categoryGroup = oneChoice<InventorySearch>({
    key: "category",
    label: t("category"),
    allLabel: t("all"),
    chosen: asked.category,
    values: categories
      .filter(({ archived }) => asked.archived || !archived)
      .map(({ id }) => id),
    labelOf: (id) =>
      categories.find((other) => other.id === id)?.name ?? t("deletedCategory"),
    choose: inCategory,
  });
  // The fields to filter by: those with values in use, or ticked. The counts
  // are of the category in the address, until it follows.
  const fieldGroups = (category?.fields ?? []).flatMap((field) => {
    const chosen = asked.fieldValues[field.id] ?? [];
    const inUse =
      category?.id === current.category ? (counts[field.id] ?? []) : [];
    if (!chosen.length && !inUse.length) return [];
    return [
      severalChoices<InventorySearch>({
        key: field.id,
        label: field.name,
        chosen,
        values: inUse,
        labelOf: (value) => valueLabel(field, value),
        activeLabelOf: (value) =>
          t("fieldFilter", {
            field: field.name,
            value: valueLabel(field, value),
          }),
        countLabel: (count) => t("variantCount", { count }),
        choose: (values) => ({
          fieldValues: { ...asked.fieldValues, [field.id]: values },
        }),
      }),
    ];
  });

  return (
    <>
      {low.names.length > 0 && (
        <LowStockBanner
          low={low}
          filterOn={asked.lowStock}
          // The search and other filters could hide what it names, or some
          // of everything.
          onToggle={() =>
            change({ ...noFilters, q: "", lowStock: !asked.lowStock })
          }
        />
      )}
      <ListFilters
        search={search}
        groups={[categoryGroup, ...fieldGroups]}
        switches={[
          {
            key: "low",
            label: t("lowStock"),
            on: asked.lowStock,
            turn: (lowStock) => ({ lowStock }),
          },
          {
            key: "archived",
            label: t("archivedOnly"),
            on: asked.archived,
            // An archived category is only there to choose among what's
            // archived.
            turn: (archived) => ({
              archived,
              ...(!archived && category?.archived && inCategory("")),
            }),
          },
        ]}
        shownCount={shownCount}
        searchPlaceholder={t("searchPlaceholder")}
        noMatchesHint={t("noMatchesHint")}
        doneLabel={t("showResults", { count: shownCount })}
      />
    </>
  );
}
