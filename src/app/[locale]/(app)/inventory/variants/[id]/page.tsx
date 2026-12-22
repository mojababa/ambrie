import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FieldValues } from "@/components/inventory/field-values";
import { Swatch } from "@/components/inventory/swatch";
import { VariantStock } from "@/components/inventory/variant-stock";
import { BackLink } from "@/components/ui/back-link";
import { Notice } from "@/components/ui/notice";
import { Loader } from "@/components/ui/loader";
import { linkStyle } from "@/components/ui/styles";
import { getWorkspace } from "@/server/accounts/workspaces";
import { takesNewStock } from "@/server/inventory/items";
import { getVariant } from "@/server/inventory/variants";
import { listVariantTransactions } from "@/server/ledger/transactions";
import { getReservations } from "@/server/projects/materials";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.inventory");
  return { title: t("title") };
}

export default function VariantPage({
  params,
}: PageProps<"/[locale]/inventory/variants/[id]">) {
  const t = useTranslations("Inventory.item");
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <BackLink href="/inventory">{t("backToInventory")}</BackLink>
      <Suspense fallback={<Loader />}>
        <VariantDetails params={params} />
      </Suspense>
    </main>
  );
}

/** A variant's details, stock, transaction history and reservations. */
async function VariantDetails({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Inventory"),
    requireWorkspaceContext(),
    params,
  ]);
  const [found, history, workspace, reservations] = await Promise.all([
    getVariant(ctx, id),
    listVariantTransactions(ctx, id),
    getWorkspace(ctx),
    getReservations(ctx, id),
  ]);
  if (!found) notFound();
  const { item, variant } = found;
  const active = takesNewStock(item, variant);

  return (
    <>
      <div className="flex flex-col gap-space-1">
        <h1 className="flex items-center gap-space-3 text-title-lg">
          <Swatch
            fields={item.category.fields}
            variant={variant}
            className="size-8"
          />
          <span className="min-w-0 break-words">
            {/* An item without variations: its only variant is the item. */}
            {variant.name ||
              (item.variants.length === 1 ? item.name : t("unnamed"))}
          </span>
        </h1>
        <p className="text-ink-muted">
          <Link href={`/inventory/items/${item.id}`} className={linkStyle}>
            {item.name}
          </Link>{" "}
          · {item.category.name}
        </p>
        <FieldValues
          fields={item.category.fields}
          values={variant.fieldValues}
        />
      </div>
      {!active && <Notice tone="calm">{t("stock.archivedNotice")}</Notice>}
      <VariantStock
        variant={variant}
        unit={item.unit}
        currency={workspace.currency}
        categoryDefault={item.category.defaultLowStockThreshold}
        active={active}
        reservations={reservations}
        history={history}
      />
    </>
  );
}
