import { ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { InventoryFilters } from "@/components/inventory/inventory-filters";
import { VariantCard } from "@/components/inventory/variant-card";
import { lowStockNames } from "@/components/inventory/variant-name";
import { VariantRow } from "@/components/inventory/variant-row";
import { VariantTile } from "@/components/inventory/variant-tile";
import { ViewSwitch } from "@/components/inventory/view-switch";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import {
  cardStyle,
  inventoryWidthStyle,
  linkStyle,
} from "@/components/ui/styles";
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
            href="/inventory/restock"
            className={buttonVariants({ variant: "outline" })}
          >
            <ShoppingBag aria-hidden />
            {t("Inventory.stock.restock")}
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
  const [variants, wholeInventory, counts] = await Promise.all([
    browseInventory(ctx, {
      search: asked.q,
      categoryId: asked.category || undefined,
      fieldValues: Object.fromEntries(
        wantedFields.map(({ id }) => [id, asked.fieldValues[id]]),
      ),
      archived: asked.archived,
      lowStock: asked.lowStock,
    }),
    // For the low stock banner, unless it's what is shown already.
    isNarrowed(asked) ? browseInventory(ctx) : undefined,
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
        low={lowStockNames(wholeInventory ?? variants, t("unnamed"))}
      />
      <div className="flex flex-col gap-space-3">
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-space-3",
            variants.length > 0 && "border-t pt-space-3",
          )}
        >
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
          {variants.length > 0 && <ViewSwitch />}
        </div>
        {variants.length ? (
          // The view is chosen on the device, which the server can't know:
          // all three are here, and the styles show one from the first frame.
          <>
            <ul className="hidden grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-space-4 view-cards:grid">
              {variants.map((variant) => (
                <VariantCard
                  key={variant.id}
                  variant={variant}
                  fields={fieldsOf.get(variant.category.id)!}
                />
              ))}
            </ul>
            <ul
              className={cn(
                cardStyle,
                "hidden grid-cols-[repeat(auto-fill,minmax(min(100%,600px),1fr))] overflow-hidden view-list:grid",
              )}
            >
              {variants.map((variant) => (
                <VariantRow
                  key={variant.id}
                  variant={variant}
                  fields={fieldsOf.get(variant.category.id)!}
                />
              ))}
            </ul>
            <ul className="hidden grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-space-4 view-swatches:grid">
              {variants.map((variant) => (
                <VariantTile key={variant.id} variant={variant} />
              ))}
            </ul>
          </>
        ) : (
          // Nothing found is for the filters to say, with a way out.
          !isNarrowed(current) && <EmptyState kind="materials" />
        )}
      </div>
    </>
  );
}
