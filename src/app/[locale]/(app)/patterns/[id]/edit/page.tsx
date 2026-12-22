import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PatternForm } from "@/components/patterns/pattern-form";
import { PatternLifecycleButtons } from "@/components/patterns/pattern-lifecycle-buttons";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { getPattern } from "@/server/patterns/patterns";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Patterns.pattern");
  return { title: t("editTitle") };
}

export default function EditPatternPage({
  params,
}: PageProps<"/[locale]/patterns/[id]/edit">) {
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <EditPattern params={params} />
      </Suspense>
    </main>
  );
}

async function EditPattern({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    params,
  ]);
  const pattern = await getPattern(ctx, id);
  if (!pattern) notFound();

  return (
    <>
      <BackLink href={`/patterns/${pattern.id}`}>
        {t("pattern.backToPattern")}
      </BackLink>
      <h1 className="text-title-lg">{t("pattern.editTitle")}</h1>
      <PatternForm pattern={pattern} />
      <section className="flex flex-col gap-space-3 border-t pt-space-6">
        <p className="text-small text-ink-muted">{t("lifecycle.hint")}</p>
        <PatternLifecycleButtons id={pattern.id} archived={pattern.archived} />
      </section>
    </>
  );
}
