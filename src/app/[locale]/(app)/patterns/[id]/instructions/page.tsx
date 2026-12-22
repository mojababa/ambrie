import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { InstructionsEditor } from "@/components/patterns/instructions-editor";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { getStitchTerminology } from "@/server/accounts/preferences";
import { getInstructions } from "@/server/patterns/instructions";
import { getPattern } from "@/server/patterns/patterns";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Patterns.instructions");
  return { title: t("editTitle") };
}

export default function EditInstructionsPage({
  params,
}: PageProps<"/[locale]/patterns/[id]/instructions">) {
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <EditInstructions params={params} />
      </Suspense>
    </main>
  );
}

async function EditInstructions({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    params,
  ]);
  const [pattern, parts, terminology] = await Promise.all([
    getPattern(ctx, id),
    getInstructions(ctx, id),
    getStitchTerminology(ctx),
  ]);
  if (!pattern) notFound();

  return (
    <>
      <BackLink href={`/patterns/${pattern.id}`}>
        {t("pattern.backToPattern")}
      </BackLink>
      <div className="flex flex-col gap-space-1">
        <h1 className="text-title-lg">{t("instructions.editTitle")}</h1>
        <p className="break-words text-ink-muted">{pattern.name}</p>
      </div>
      <p className="text-small text-ink-muted">{t("instructions.intro")}</p>
      <InstructionsEditor
        patternId={pattern.id}
        parts={parts}
        terminology={terminology}
      />
    </>
  );
}
