import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  InventoryFilters,
  type InventorySearchParams,
} from "@/components/inventory/inventory-filters";
import { MaterialCard } from "@/components/inventory/material-card";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { browseInventory, fieldValueOptions } from "@/server/inventory/browse";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.inventory");
  return { title: t("title") };
}

type SearchParams = Record<string, string | string[] | undefined>;

function parseSearchParams(params: SearchParams): InventorySearchParams {
  const one = (value: SearchParams[string]) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  const fieldValues: Record<string, string> = {};
  for (const [name, value] of Object.entries(params)) {
    if (name.startsWith("f.") && one(value)) {
      fieldValues[name.slice(2)] = one(value);
    }
  }
  return {
    q: one(params.q),
    category: one(params.category),
    fieldValues,
    archived: one(params.archived) === "1",
    lowStock: one(params.low) === "1",
  };
}

export default function InventoryPage({
  searchParams,
}: PageProps<"/[locale]/inventory">) {
  const t = useTranslations();
  return (
    <main className="flex flex-col gap-space-6">
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <h1 className="text-title-lg">{t("AppPages.inventory.title")}</h1>
        <div className="flex flex-wrap gap-space-3">
          <Link href="/inventory/items/new" className={buttonVariants()}>
            {t("Inventory.newItem")}
          </Link>
          <Link
            href="/inventory/categories"
            className={buttonVariants({ variant: "outline" })}
          >
            {t("Inventory.categories")}
          </Link>
        </div>
      </div>
      <Suspense fallback={<Loader />}>
        <Inventory searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Inventory({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const ctx = await requireWorkspaceContext();
  const current = parseSearchParams(await searchParams);
  const [active, archived] = await Promise.all([
    listCategories(ctx),
    listCategories(ctx, { archived: true }),
  ]);
  const categories = new Map(
    [...active, ...archived].map((category) => [category.id, category]),
  );
  const selected = categories.get(current.category);
  // Only the chosen category's field filters apply: the form may still send
  // those of the category picked before.
  const fieldValues = Object.fromEntries(
    (selected?.fields ?? []).flatMap((field) =>
      current.fieldValues[field.id]
        ? [[field.id, current.fieldValues[field.id]]]
        : [],
    ),
  );
  const [items, options] = await Promise.all([
    browseInventory(ctx, {
      search: current.q,
      categoryId: current.category || undefined,
      fieldValues,
      archived: current.archived,
      lowStock: current.lowStock,
    }),
    selected ? fieldValueOptions(ctx, selected.id) : {},
  ]);
  const filtered =
    current.q ||
    current.category ||
    Object.keys(fieldValues).length ||
    // Archived and running low: neither message alone is right.
    (current.archived && current.lowStock);

  return (
    <>
      <InventoryFilters
        current={{ ...current, fieldValues }}
        // The archived view can also narrow to an archived category.
        categories={current.archived ? [...active, ...archived] : active}
        fields={selected?.fields ?? []}
        options={options}
      />
      {items.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] items-start gap-space-4">
          {items.map((item) => (
            <MaterialCard
              key={item.id}
              item={item}
              fields={categories.get(item.category.id)!.fields}
            />
          ))}
        </ul>
      ) : (
        <EmptyInventory
          archived={current.archived}
          lowStock={current.lowStock}
          filtered={Boolean(filtered)}
        />
      )}
    </>
  );
}

function EmptyInventory({
  archived,
  lowStock,
  filtered,
}: {
  archived: boolean;
  lowStock: boolean;
  filtered: boolean;
}) {
  const t = useTranslations("Inventory");
  if (filtered) {
    return <EmptyState kind="search" />;
  }
  if (archived) {
    return <EmptyStateInline>{t("noArchived")}</EmptyStateInline>;
  }
  if (lowStock) {
    return <EmptyStateInline>{t("noLowStock")}</EmptyStateInline>;
  }
  return <EmptyState kind="materials" />;
}
