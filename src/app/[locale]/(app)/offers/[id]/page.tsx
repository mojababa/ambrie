import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { StoredImage } from "@/components/app/stored-image";
import { OfferPhotos } from "@/components/offers/offer-photos";
import { OfferPricing } from "@/components/offers/offer-pricing";
import { OfferSellButton } from "@/components/offers/offer-sell-button";
import { BackLink } from "@/components/ui/back-link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { Loader } from "@/components/ui/loader";
import { Notice } from "@/components/ui/notice";
import {
  itemLinkStyle,
  linkStyle,
  listStyle,
  photoFrameStyle,
} from "@/components/ui/styles";
import { fromMinorUnits, moneyFormat } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getWorkspace } from "@/server/accounts/workspaces";
import { getOffer } from "@/server/offers/offers";
import { getOfferPricing } from "@/server/offers/pricing";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.offers");
  return { title: t("title") };
}

export default function OfferPage({
  params,
}: PageProps<"/[locale]/offers/[id]">) {
  const t = useTranslations("Offers.offer");
  return (
    <main className="flex flex-col gap-space-6">
      <BackLink href="/offers">{t("backToOffers")}</BackLink>
      <Suspense fallback={<Loader />}>
        <OfferDetails params={params} />
      </Suspense>
    </main>
  );
}

async function OfferDetails({ params }: { params: Promise<{ id: string }> }) {
  const [t, tFiles, format, ctx, { id }] = await Promise.all([
    getTranslations("Offers"),
    getTranslations("Patterns.files"),
    getFormatter(),
    requireWorkspaceContext(),
    params,
  ]);
  const [offer, pricing, { currency }] = await Promise.all([
    getOffer(ctx, id),
    getOfferPricing(ctx, id),
    getWorkspace(ctx),
  ]);
  if (!offer || !pricing) notFound();
  const cover = offer.photos.find((photo) => photo.cover);
  const facts = [
    {
      term: t("offer.price"),
      value:
        offer.listedPrice === null
          ? t("noPrice")
          : format.number(
              fromMinorUnits(offer.listedPrice, currency),
              moneyFormat(currency),
            ),
    },
    {
      term: t("offer.stock"),
      value: offer.finishedStock
        ? t("inStock", { count: offer.finishedStock })
        : t("madeToOrder"),
    },
  ];

  return (
    <>
      {cover && (
        <StoredImage
          fileId={cover.id}
          alt={tFiles("coverOf", { name: offer.name })}
          className={cn(photoFrameStyle(false), "w-full max-w-md object-cover")}
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-space-3">
        <div className="flex min-w-0 flex-col gap-space-1">
          <h1 className="text-title-lg break-words">{offer.name}</h1>
          {offer.pattern && (
            <p className="text-small text-ink-muted">
              {t("offer.madeFrom")}{" "}
              <Link
                href={`/patterns/${offer.pattern.id}`}
                className={linkStyle}
              >
                {offer.pattern.name}
              </Link>
              {offer.pattern.archived && ` (${t("offer.archivedPattern")})`}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-space-3">
          {!offer.archived && (
            <Link
              href={`/projects/new?offer=${offer.id}`}
              className={buttonVariants()}
            >
              {t("offer.startProject")}
            </Link>
          )}
          <Link
            href={`/offers/${offer.id}/edit`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("offer.edit")}
          </Link>
        </div>
      </div>
      {offer.archived && (
        <Notice tone="calm">{t("offer.archivedNotice")}</Notice>
      )}
      <FactList facts={facts} />
      {offer.description ? (
        <p className="break-words whitespace-pre-wrap">{offer.description}</p>
      ) : (
        <EmptyStateInline>{t("offer.noDescription")}</EmptyStateInline>
      )}
      <OfferPricing
        pricing={pricing}
        currency={currency}
        hasPattern={offer.pattern !== null}
      />
      <section
        aria-label={t("offer.pieces")}
        className="flex flex-col gap-space-3"
      >
        <div className="flex flex-col gap-space-1">
          <h2 className="text-title-md">{t("offer.pieces")}</h2>
          <p className="text-small text-ink-muted">{t("offer.piecesHint")}</p>
        </div>
        {offer.finishedPieces.length > 0 && (
          <OfferSellButton piece={offer.finishedPieces[0]} />
        )}
        {offer.finishedPieces.length ? (
          <ul className={listStyle}>
            {offer.finishedPieces.map((piece) => (
              <li key={piece.id} className="px-space-4 py-space-3">
                <Link href={`/projects/${piece.id}`} className={itemLinkStyle}>
                  {piece.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyStateInline>{t("offer.noPieces")}</EmptyStateInline>
        )}
      </section>
      <OfferPhotos offerId={offer.id} photos={offer.photos} />
    </>
  );
}
