import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AddForm } from "@/components/inventory/add-form";
import { BackLink } from "@/components/ui/back-link";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { linkStyle } from "@/components/ui/styles";
import { getWorkspace } from "@/server/accounts/workspaces";
import { materialsToAddTo } from "@/server/inventory/adding";
import { fieldValueOptions } from "@/server/inventory/browse";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Inventory");
  return { title: t("add") };
}

/**
 * Adding to the inventory, in one form. It can start with a category
 * (`?category=`) or, for another variant of it, with a material (`?item=`).
 */
export default function AddToInventoryPage({
  searchParams,
}: PageProps<"/[locale]/inventory/items/new">) {
  const t = useTranslations("Inventory");
  return (
    <main className="flex max-w-5xl flex-col gap-space-6">
      <BackLink href="/inventory">{t("item.backToInventory")}</BackLink>
      <header className="flex flex-col gap-space-1">
        <h1 className="text-title-lg">{t("add")}</h1>
        <p className="text-ink-muted">{t("adding.intro")}</p>
      </header>
      <Suspense fallback={<Loader />}>
        <AddToInventory searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AddToInventory({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [t, ctx, params] = await Promise.all([
    getTranslations("Inventory"),
    requireWorkspaceContext(),
    searchParams,
  ]);
  const categories = await listCategories(ctx);
  if (!categories.length) {
    return (
      <EmptyStateInline>
        {t("item.noCategories")}{" "}
        <Link href="/inventory/categories/new" className={linkStyle}>
          {t("categoryPage.new")}
        </Link>
      </EmptyStateInline>
    );
  }

  const [materials, { currency }, ...suggestions] = await Promise.all([
    materialsToAddTo(ctx),
    getWorkspace(ctx),
    ...categories.map(({ id }) => fieldValueOptions(ctx, id)),
  ]);
  const addTo = materials.find(({ id }) => id === params.item);
  const categoryId =
    addTo?.categoryId ??
    categories.find(({ id }) => id === params.category)?.id;
  return (
    <AddForm
      // Opened for another material, it starts over.
      key={`${addTo?.id} ${categoryId}`}
      categories={categories}
      materials={materials}
      suggestions={Object.assign({}, ...suggestions)}
      currency={currency}
      categoryId={categoryId}
      addTo={addTo}
    />
  );
}
