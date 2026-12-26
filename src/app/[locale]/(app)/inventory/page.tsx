import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  InventoryFilters,
  type InventorySearchParams,
} from "@/components/inventory/inventory-filters";
import { VariantCard } from "@/components/inventory/variant-card";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { inventoryWidthStyle, linkStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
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
    <main className={cn(inventoryWidthStyle, "flex flex-col gap-space-6")}>
      <header className="flex flex-wrap items-end justify-between gap-space-4">
        <div className="flex flex-col gap-space-1">
          <h1 className="text-title-lg">{t("AppPages.inventory.title")}</h1>
          <p className="text-ink-muted">{t("AppPages.inventory.intro")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-space-4 gap-y-space-1">
          <Link href="/inventory/items/new" className={buttonVariants()}>
            {t("Inventory.add")}
          </Link>
          <Link
            href="/inventory/categories"
            className={cn(
              linkStyle,
              "flex min-h-control items-center text-small",
            )}
          >
            {t("Inventory.categories")}
          </Link>
        </div>
      </header>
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
  const [t, ctx] = await Promise.all([
    getTranslations("Inventory"),
    requireWorkspaceContext(),
  ]);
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
  const [variants, options] = await Promise.all([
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
    current.q || current.category || current.archived || current.lowStock;

  return (
    <>
      <InventoryFilters
        current={{ ...current, fieldValues }}
        // The archived view can also narrow to an archived category.
        categories={current.archived ? [...active, ...archived] : active}
        fields={selected?.fields ?? []}
        options={options}
      />
      {variants.length ? (
        <div className="flex flex-col gap-space-3">
          <p className="text-small text-ink-muted">
            {t("variantCount", { count: variants.length })}
          </p>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-space-4">
            {variants.map((variant) => (
              <VariantCard
                key={variant.id}
                variant={variant}
                fields={categories.get(variant.category.id)!.fields}
              />
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState kind={filtered ? "search" : "materials"} />
      )}
    </>
  );
}
