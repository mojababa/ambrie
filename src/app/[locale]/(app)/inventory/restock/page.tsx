import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { RestockForm } from "@/components/inventory/restock-form";
import { BackLink } from "@/components/ui/back-link";
import { EmptyState } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { inventoryWidthStyle, linkStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { getWorkspace } from "@/server/accounts/workspaces";
import { browseInventory } from "@/server/inventory/browse";
import { listCategories } from "@/server/inventory/categories";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Inventory.restock");
  return { title: t("title") };
}

/**
 * Counting in everything just bought, on one page. It can start with only
 * what's running low (`?low=1`).
 */
export default function RestockPage({
  searchParams,
}: PageProps<"/[locale]/inventory/restock">) {
  const t = useTranslations("Inventory");
  return (
    <main
      className={cn(
        inventoryWidthStyle,
        "flex flex-col gap-space-6 max-md:flex-1",
      )}
    >
      <BackLink href="/inventory">{t("item.backToInventory")}</BackLink>
      <header className="flex flex-wrap items-end justify-between gap-x-space-6 gap-y-space-1">
        <div className="flex max-w-prose flex-col gap-space-1">
          <h1 className="text-title-lg">{t("restock.title")}</h1>
          <p className="text-ink-muted">{t("restock.intro")}</p>
        </div>
        <p className="text-ink-muted">
          {t.rich("restock.addNew", {
            link: (chunks) => (
              <Link href="/inventory/items/new" className={linkStyle}>
                {chunks}
              </Link>
            ),
          })}
        </p>
      </header>
      <Suspense fallback={<Loader />}>
        <Restock searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Restock({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [ctx, params] = await Promise.all([
    requireWorkspaceContext(),
    searchParams,
  ]);
  const [variants, categories, { currency }] = await Promise.all([
    browseInventory(ctx),
    listCategories(ctx),
    getWorkspace(ctx),
  ]);
  if (!variants.length) return <EmptyState kind="materials" />;

  const startLow = params.low === "1";
  return (
    <RestockForm
      // Opened the other way, it starts over.
      key={String(startLow)}
      groups={categories
        .map(({ id, name, fields }) => ({
          id,
          name,
          fields,
          variants: variants.filter(({ category }) => category.id === id),
        }))
        .filter((group) => group.variants.length)}
      currency={currency}
      startLow={startLow}
    />
  );
}
