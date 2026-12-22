import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { OfferForm } from "@/components/offers/offer-form";
import { OfferLifecycleButtons } from "@/components/offers/offer-lifecycle-buttons";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { getWorkspace } from "@/server/accounts/workspaces";
import { getOffer } from "@/server/offers/offers";
import { getOfferPricing } from "@/server/offers/pricing";
import { browsePatterns } from "@/server/patterns/browse";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Offers.offer");
  return { title: t("editTitle") };
}

export default function EditOfferPage({
  params,
}: PageProps<"/[locale]/offers/[id]/edit">) {
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <EditOffer params={params} />
      </Suspense>
    </main>
  );
}

async function EditOffer({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Offers"),
    requireWorkspaceContext(),
    params,
  ]);
  const [offer, pricing, patterns, workspace] = await Promise.all([
    getOffer(ctx, id),
    getOfferPricing(ctx, id),
    browsePatterns(ctx),
    getWorkspace(ctx),
  ]);
  if (!offer || !pricing) notFound();

  return (
    <>
      <BackLink href={`/offers/${offer.id}`}>{t("offer.backToOffer")}</BackLink>
      <h1 className="text-title-lg">{t("offer.editTitle")}</h1>
      <OfferForm
        offer={offer}
        patterns={patterns.map(({ id, name }) => ({ id, name }))}
        currency={workspace.currency}
        pricing={pricing.inputs}
      />
      <section className="flex flex-col gap-space-3 border-t pt-space-6">
        <p className="text-small text-ink-muted">{t("lifecycle.hint")}</p>
        <OfferLifecycleButtons id={offer.id} archived={offer.archived} />
      </section>
    </>
  );
}
