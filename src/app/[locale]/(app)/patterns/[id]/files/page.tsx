import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AttachmentsEditor } from "@/components/patterns/attachments-editor";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { getAttachments } from "@/server/patterns/attachments";
import { getPattern } from "@/server/patterns/patterns";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Patterns.files");
  return { title: t("editTitle") };
}

export default function PatternFilesPage({
  params,
}: PageProps<"/[locale]/patterns/[id]/files">) {
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <ManageFiles params={params} />
      </Suspense>
    </main>
  );
}

async function ManageFiles({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Patterns"),
    requireWorkspaceContext(),
    params,
  ]);
  const [pattern, attachments] = await Promise.all([
    getPattern(ctx, id),
    getAttachments(ctx, id),
  ]);
  if (!pattern) notFound();

  return (
    <>
      <BackLink href={`/patterns/${pattern.id}`}>
        {t("pattern.backToPattern")}
      </BackLink>
      <div className="flex flex-col gap-space-1">
        <h1 className="text-title-lg">{t("files.editTitle")}</h1>
        <p className="break-words text-ink-muted">{pattern.name}</p>
      </div>
      <p className="text-small text-ink-muted">{t("files.intro")}</p>
      <AttachmentsEditor patternId={pattern.id} attachments={attachments} />
    </>
  );
}
