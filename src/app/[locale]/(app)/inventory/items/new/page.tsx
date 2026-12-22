import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ItemForm } from "@/components/inventory/item-form";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { linkStyle } from "@/components/ui/styles";
import { fieldValueOptions } from "@/server/inventory/browse";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Inventory.item");
  return { title: t("newTitle") };
}

/** Adding an item: first its category (`?category=`), then its details. */
export default function NewItemPage({
  searchParams,
}: PageProps<"/[locale]/inventory/items/new">) {
  const t = useTranslations("Inventory.item");
  return (
    <main className="flex max-w-xl flex-col gap-space-6">
      <BackLink href="/inventory">{t("backToInventory")}</BackLink>
      <h1 className="text-title-lg">{t("newTitle")}</h1>
      <Suspense fallback={<Loader />}>
        <NewItem searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function NewItem({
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
  const category = categories.find(({ id }) => id === params.category);

  if (!category) {
    return (
      <section className="flex flex-col gap-space-3">
        <h2 className="text-title-md">{t("item.chooseCategory")}</h2>
        {categories.length ? (
          <ul className="flex flex-wrap gap-space-2">
            {categories.map(({ id, name }) => (
              <li key={id}>
                <Link
                  href={`/inventory/items/new?category=${id}`}
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyStateInline>
            {t("item.noCategories")}{" "}
            <Link href="/inventory/categories/new" className={linkStyle}>
              {t("categoryPage.new")}
            </Link>
          </EmptyStateInline>
        )}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-space-5">
      <p className="text-ink-muted">
        {t("category")}: {category.name} ·{" "}
        <Link href="/inventory/items/new" className={linkStyle}>
          {t("item.chooseCategory")}
        </Link>
      </p>
      <ItemForm
        mode="create"
        categoryId={category.id}
        fields={category.fields}
        suggestions={await fieldValueOptions(ctx, category.id)}
      />
    </section>
  );
}
