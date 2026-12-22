import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SessionGate } from "@/components/app/session-gate";
import { CategoryForm } from "@/components/inventory/category-form";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Inventory.categoryPage");
  return { title: t("newTitle") };
}

export default function NewCategoryPage() {
  const t = useTranslations("Inventory.categoryPage");
  return (
    <main className="flex max-w-xl flex-col gap-space-6">
      <BackLink href="/inventory/categories">{t("backToCategories")}</BackLink>
      <h1 className="text-title-lg">{t("newTitle")}</h1>
      <Suspense fallback={<Loader />}>
        <SessionGate>
          <CategoryForm />
        </SessionGate>
      </Suspense>
    </main>
  );
}
