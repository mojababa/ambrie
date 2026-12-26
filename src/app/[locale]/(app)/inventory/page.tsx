import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { InventoryFilters } from "@/components/inventory/inventory-filters";
import { VariantCard } from "@/components/inventory/variant-card";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { inventoryWidthStyle, linkStyle } from "@/components/ui/styles";
import {
  isNarrowed,
  parseInventorySearch,
  type InventorySearch,
} from "@/lib/inventory-search";
import { cn } from "@/lib/utils";
import {
  asInUse,
  browseInventory,
  fieldValueCounts,
  type FieldValueCount,
} from "@/server/inventory/browse";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.inventory");
  return { title: t("title") };
}

type SearchParams = Record<string, string | string[] | undefined>;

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
  const asked = parseInventorySearch(await searchParams);
  const [active, archived] = await Promise.all([
    listCategories(ctx),
    listCategories(ctx, { archived: true }),
  ]);
  const categories = [...active, ...archived];
  const fieldsOf = new Map(categories.map(({ id, fields }) => [id, fields]));
  // Only the chosen category's field filters apply.
  const wantedFields = (fieldsOf.get(asked.category) ?? []).filter(
    ({ id }) => asked.fieldValues[id],
  );
  const noCounts: Record<string, FieldValueCount[]> = {};
  const [variants, counts] = await Promise.all([
    browseInventory(ctx, {
      search: asked.q,
      categoryId: asked.category || undefined,
      fieldValues: Object.fromEntries(
        wantedFields.map(({ id }) => [id, asked.fieldValues[id]]),
      ),
      archived: asked.archived,
      lowStock: asked.lowStock,
    }),
    fieldsOf.has(asked.category)
      ? fieldValueCounts(ctx, asked.category, { archived: asked.archived })
      : noCounts,
  ]);
  const current: InventorySearch = {
    ...asked,
    fieldValues: Object.fromEntries(
      wantedFields.map((field) => [
        field.id,
        asInUse(field, asked.fieldValues[field.id], counts[field.id]),
      ]),
    ),
  };

  return (
    <>
      <InventoryFilters
        current={current}
        categories={categories.map(({ id, name, archived, fields }) => ({
          id,
          name,
          archived,
          fields,
        }))}
        counts={counts}
        shownCount={variants.length}
      />
      <div className="flex flex-col gap-space-3">
        {/* Announced as the results change. `aria-live`, though the role
            implies it, keeps it so behind the filters' sheet on a phone. */}
        <p
          role="status"
          aria-live="polite"
          className={cn(
            "text-small text-ink-muted",
            !variants.length && "sr-only",
          )}
        >
          {t("variantCount", { count: variants.length })}
        </p>
        {variants.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-space-4">
            {variants.map((variant) => (
              <VariantCard
                key={variant.id}
                variant={variant}
                fields={fieldsOf.get(variant.category.id)!}
              />
            ))}
          </ul>
        ) : (
          // Nothing found is for the filters to say, with a way out.
          !isNarrowed(current) && <EmptyState kind="materials" />
        )}
      </div>
    </>
  );
}
