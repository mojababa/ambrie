import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { OfferForm } from "@/components/offers/offer-form";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { getWorkspace } from "@/server/accounts/workspaces";
import { browsePatterns } from "@/server/patterns/browse";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Offers.offer");
  return { title: t("newTitle") };
}

export default function NewOfferPage() {
  const t = useTranslations("Offers.offer");
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <BackLink href="/offers">{t("backToOffers")}</BackLink>
      <h1 className="text-title-lg">{t("newTitle")}</h1>
      <Suspense fallback={<Loader />}>
        <NewOffer />
      </Suspense>
    </main>
  );
}

async function NewOffer() {
  const ctx = await requireWorkspaceContext();
  const [patterns, workspace] = await Promise.all([
    browsePatterns(ctx),
    getWorkspace(ctx),
  ]);
  return (
    <OfferForm
      patterns={patterns.map(({ id, name }) => ({ id, name }))}
      currency={workspace.currency}
    />
  );
}
