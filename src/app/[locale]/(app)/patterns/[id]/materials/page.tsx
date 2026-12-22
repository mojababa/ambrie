import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { MaterialsEditor } from "@/components/patterns/materials-editor";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import {
  getMaterialChoices,
  getMaterialSlots,
} from "@/server/patterns/materials";
import { getPattern } from "@/server/patterns/patterns";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Patterns.materials");
  return { title: t("editTitle") };
}

export default function EditMaterialsPage({
  params,
}: PageProps<"/[locale]/patterns/[id]/materials">) {
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <EditMaterials params={params} />
      </Suspense>
    </main>
  );
}

async function EditMaterials({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    params,
  ]);
  const [pattern, slots, choices] = await Promise.all([
    getPattern(ctx, id),
    getMaterialSlots(ctx, id),
    getMaterialChoices(ctx),
  ]);
  if (!pattern) notFound();

  return (
    <>
      <BackLink href={`/patterns/${pattern.id}`}>
        {t("pattern.backToPattern")}
      </BackLink>
      <div className="flex flex-col gap-space-1">
        <h1 className="text-title-lg">{t("materials.editTitle")}</h1>
        <p className="break-words text-ink-muted">{pattern.name}</p>
      </div>
      <p className="text-small text-ink-muted">{t("materials.intro")}</p>
      <MaterialsEditor patternId={pattern.id} slots={slots} choices={choices} />
    </>
  );
}
