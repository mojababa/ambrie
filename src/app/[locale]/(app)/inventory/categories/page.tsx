import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { itemLinkStyle, listStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Inventory.categoryPage");
  return { title: t("title") };
}

export default function CategoriesPage({
  searchParams,
}: PageProps<"/[locale]/inventory/categories">) {
  const t = useTranslations("Inventory");
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <BackLink href="/inventory">{t("item.backToInventory")}</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <h1 className="text-title-lg">{t("categoryPage.title")}</h1>
        <Link href="/inventory/categories/new" className={buttonVariants()}>
          {t("categoryPage.new")}
        </Link>
      </div>
      <Suspense fallback={<Loader />}>
        <Categories searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Categories({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [t, ctx, params] = await Promise.all([
    getTranslations("Inventory.categoryPage"),
    requireWorkspaceContext(),
    searchParams,
  ]);
  const archived = params.archived === "1";
  const categories = await listCategories(ctx, { archived });

  return (
    <>
      {categories.length ? (
        <ul className={listStyle}>
          {categories.map((category) => (
            <li
              key={category.id}
              className="flex flex-wrap items-center justify-between gap-x-space-3 px-space-4 py-space-3"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <Link
                  href={`/inventory/categories/${category.id}`}
                  className={cn(itemLinkStyle, "font-heading text-title-sm")}
                >
                  {category.name}
                </Link>
                <span className="text-small text-ink-muted">
                  {category.fields.map(({ name }) => name).join(" · ") ||
                    t("noFields")}
                </span>
              </div>
              {!archived && (
                <Link
                  href={`/inventory?category=${category.id}`}
                  className={buttonVariants({ variant: "text" })}
                >
                  {t("showItems")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        archived && <EmptyStateInline>{t("noArchived")}</EmptyStateInline>
      )}
      <Link
        href={
          archived
            ? "/inventory/categories"
            : "/inventory/categories?archived=1"
        }
        className={cn(
          buttonVariants({ variant: "text" }),
          "-ml-space-1 self-start",
        )}
      >
        {archived ? t("showActive") : t("showArchived")}
      </Link>
    </>
  );
}
