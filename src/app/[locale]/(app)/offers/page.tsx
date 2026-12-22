import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  OfferFilters,
  type OfferSearchParams,
} from "@/components/offers/offer-filters";
import { OfferListRow } from "@/components/offers/offer-list-row";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { getWorkspace } from "@/server/accounts/workspaces";
import { browseOffers } from "@/server/offers/browse";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.offers");
  return { title: t("title") };
}

type SearchParams = Record<string, string | string[] | undefined>;

function parseSearchParams(params: SearchParams): OfferSearchParams {
  const one = (value: SearchParams[string]) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  return { q: one(params.q), archived: one(params.archived) === "1" };
}

export default function OffersPage({
  searchParams,
}: PageProps<"/[locale]/offers">) {
  const t = useTranslations();
  return (
    <main className="flex flex-col gap-space-6">
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <h1 className="text-title-lg">{t("AppPages.offers.title")}</h1>
        <Link href="/offers/new" className={buttonVariants()}>
          {t("Offers.newOffer")}
        </Link>
      </div>
      <Suspense fallback={<Loader />}>
        <Offers searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Offers({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [t, ctx, params] = await Promise.all([
    getTranslations("Offers"),
    requireWorkspaceContext(),
    searchParams,
  ]);
  const current = parseSearchParams(params);
  const [offers, { currency }] = await Promise.all([
    browseOffers(ctx, { search: current.q, archived: current.archived }),
    getWorkspace(ctx),
  ]);

  return (
    <>
      <OfferFilters key={JSON.stringify(current)} current={current} />
      {offers.length ? (
        // 10px is the design system's own gap between rows.
        <ul className="flex flex-col gap-2.5">
          {offers.map((offer) => (
            <OfferListRow key={offer.id} offer={offer} currency={currency} />
          ))}
        </ul>
      ) : (
        <EmptyStateInline>
          {current.q
            ? t("noMatches")
            : current.archived
              ? t("noArchived")
              : t("empty")}
        </EmptyStateInline>
      )}
    </>
  );
}
