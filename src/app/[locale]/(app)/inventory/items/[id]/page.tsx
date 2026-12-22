import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FieldValues } from "@/components/inventory/field-values";
import { ItemForm } from "@/components/inventory/item-form";
import { LifecycleButtons } from "@/components/inventory/lifecycle-buttons";
import { Swatch } from "@/components/inventory/swatch";
import { VariantForm } from "@/components/inventory/variant-form";
import {
  StockSummary,
  VariantStock,
} from "@/components/inventory/variant-stock";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { ListMotion } from "@/components/ui/list-motion";
import { Loader } from "@/components/ui/loader";
import { Notice } from "@/components/ui/notice";
import { cardStyle } from "@/components/ui/styles";
import type { Currency } from "@/lib/currencies";
import { cn } from "@/lib/utils";
import { getWorkspace } from "@/server/accounts/workspaces";
import { fieldValueOptions } from "@/server/inventory/browse";
import { getItem, takesNewStock, type Item } from "@/server/inventory/items";
import { listVariantTransactions } from "@/server/ledger/transactions";
import { getReservations } from "@/server/projects/materials";
import { requireWorkspaceContext } from "@/server/session";

import { itemLifecycleAction, variantLifecycleAction } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.inventory");
  return { title: t("title") };
}

export default function ItemPage({
  params,
}: PageProps<"/[locale]/inventory/items/[id]">) {
  const t = useTranslations("Inventory.item");
  return (
    <main className="flex max-w-2xl flex-col gap-space-8">
      <BackLink href="/inventory">{t("backToInventory")}</BackLink>
      <Suspense fallback={<Loader />}>
        <ItemDetails params={params} />
      </Suspense>
    </main>
  );
}

async function ItemDetails({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Inventory"),
    requireWorkspaceContext(),
    params,
  ]);
  const item = await getItem(ctx, id);
  if (!item) notFound();
  const [only] = item.variants;
  // An item without variations edits its details and stock as its own.
  const simple = item.variants.length === 1 && !only.name;
  const [suggestions, workspace, history, reservations] = await Promise.all([
    fieldValueOptions(ctx, item.category.id),
    getWorkspace(ctx),
    simple ? listVariantTransactions(ctx, only.id) : [],
    simple ? getReservations(ctx, only.id) : [],
  ]);

  return (
    <>
      <div className="flex flex-col gap-space-1">
        <h1 className="flex items-center gap-space-3 text-title-lg">
          {simple && (
            <Swatch
              fields={item.category.fields}
              variant={only}
              className="size-8"
            />
          )}
          <span className="min-w-0 break-words">{item.name}</span>
        </h1>
        <p className="text-ink-muted">
          {item.category.name} ·{" "}
          {t("onHand", {
            quantity: t(`units.${item.unit}`, {
              count: item.variants
                .filter((variant) => !variant.archived)
                .reduce((sum, variant) => sum + variant.onHand, 0),
            }),
          })}
        </p>
      </div>
      {item.archived && <Notice tone="calm">{t("item.archivedNotice")}</Notice>}
      {item.category.archived && (
        <Notice tone="calm">{t("item.categoryArchivedNotice")}</Notice>
      )}

      {simple && (
        <section className="flex flex-col gap-space-4">
          <h2 className="text-title-md">{t("stock.title")}</h2>
          <VariantStock
            variant={only}
            unit={item.unit}
            currency={workspace.currency}
            categoryDefault={item.category.defaultLowStockThreshold}
            active={takesNewStock(item, only)}
            reservations={reservations}
            history={history}
          />
        </section>
      )}

      <section className={cn(cardStyle, "p-space-4")}>
        <ItemForm mode="edit" item={item} />
      </section>

      {simple && item.category.fields.length > 0 && (
        <section className="flex flex-col gap-space-4">
          <h2 className="text-title-md">{t("item.details")}</h2>
          <div className={cn(cardStyle, "p-space-4")}>
            <VariantForm
              target={{ variantId: only.id }}
              fields={item.category.fields}
              suggestions={suggestions}
              named={false}
              defaults={only}
            />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-space-4">
        <div className="flex flex-col gap-space-1">
          <h2 className="text-title-md">{t("variants.title")}</h2>
          <p className="text-small text-ink-muted">{t("variants.intro")}</p>
        </div>
        {!simple && (
          <VariantList
            item={item}
            suggestions={suggestions}
            currency={workspace.currency}
          />
        )}
        {!item.archived && (
          <div className={cn(cardStyle, "p-space-4")}>
            <VariantForm
              target={{ itemId: item.id }}
              fields={item.category.fields}
              suggestions={suggestions}
              defaults={{ name: "", fieldValues: only.fieldValues }}
            />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-space-3 border-t pt-space-6">
        <p className="text-small text-ink-muted">{t("lifecycle.hint")}</p>
        <LifecycleButtons
          id={item.id}
          archived={item.archived}
          action={itemLifecycleAction}
          confirmDelete={t("lifecycle.confirmDeleteItem")}
        />
      </section>
    </>
  );
}

function VariantList({
  item,
  suggestions,
  currency,
}: {
  item: Item;
  suggestions: Record<string, string[]>;
  currency: Currency;
}) {
  const t = useTranslations("Inventory");
  return (
    <ListMotion>
      <ul className="flex flex-col gap-space-3">
        {item.variants.map((variant) => (
          <li
            key={variant.id}
            data-list-item
            className={cn(cardStyle, "flex flex-col gap-space-2 p-space-4")}
          >
            <div className="flex flex-wrap items-center justify-between gap-space-2">
              <h3 className="flex min-w-0 items-center gap-space-2 text-title-sm">
                <Swatch fields={item.category.fields} variant={variant} />
                <span className="min-w-0 break-words">
                  {variant.name || t("unnamed")}
                  {variant.archived && (
                    <span className="font-body text-small text-ink-muted">
                      {" "}
                      · {t("archived")}
                    </span>
                  )}
                </span>
              </h3>
              <Link
                href={`/inventory/variants/${variant.id}`}
                className={buttonVariants({ variant: "text" })}
              >
                {t("stock.stockAndHistory")}
              </Link>
            </div>
            <StockSummary
              variant={variant}
              unit={item.unit}
              currency={currency}
            />
            <FieldValues
              fields={item.category.fields}
              values={variant.fieldValues}
            />
            <details>
              <summary className="cursor-pointer py-space-3 text-small font-semibold text-pink-deep hover:text-ink">
                {t("variants.edit")}
              </summary>
              <div className="flex flex-col gap-space-4 pt-space-2">
                <VariantForm
                  target={{ variantId: variant.id }}
                  fields={item.category.fields}
                  suggestions={suggestions}
                  defaults={variant}
                />
                <LifecycleButtons
                  id={variant.id}
                  archived={variant.archived}
                  action={variantLifecycleAction}
                  confirmDelete={t("lifecycle.confirmDeleteVariant")}
                />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </ListMotion>
  );
}
