import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SessionGate } from "@/components/app/session-gate";
import { PatternForm } from "@/components/patterns/pattern-form";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Patterns.pattern");
  return { title: t("newTitle") };
}

export default function NewPatternPage() {
  const t = useTranslations("Patterns.pattern");
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <BackLink href="/patterns">{t("backToPatterns")}</BackLink>
      <h1 className="text-title-lg">{t("newTitle")}</h1>
      <Suspense fallback={<Loader />}>
        <SessionGate>
          <PatternForm />
        </SessionGate>
      </Suspense>
    </main>
  );
}
