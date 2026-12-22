import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ProjectForm } from "@/components/projects/project-form";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { getWorkspace } from "@/server/accounts/workspaces";
import { getProject } from "@/server/projects/projects";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Projects.project");
  return { title: t("editTitle") };
}

export default function EditProjectPage({
  params,
}: PageProps<"/[locale]/projects/[id]/edit">) {
  return (
    <main className="flex max-w-2xl flex-col gap-space-6">
      <Suspense fallback={<Loader />}>
        <EditProject params={params} />
      </Suspense>
    </main>
  );
}

async function EditProject({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Projects.project"),
    requireWorkspaceContext(),
    params,
  ]);
  const [project, workspace] = await Promise.all([
    getProject(ctx, id),
    getWorkspace(ctx),
  ]);
  if (!project) notFound();
  return (
    <>
      <BackLink href={`/projects/${project.id}`}>{project.name}</BackLink>
      <h1 className="text-title-lg">{t("editTitle")}</h1>
      <ProjectForm project={project} currency={workspace.currency} />
    </>
  );
}
