import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ProjectBoard } from "@/components/projects/project-board";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Loader } from "@/components/ui/loader";
import { reservingStatuses } from "@/lib/projects";
import { getBoard } from "@/server/projects/projects";
import { requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.projects");
  return { title: t("title") };
}

export default function ProjectsPage() {
  const t = useTranslations();
  return (
    <main className="flex flex-col gap-space-6">
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <h1 className="text-title-lg">{t("AppPages.projects.title")}</h1>
        <Link href="/projects/new" className={buttonVariants()}>
          {t("Projects.newProject")}
        </Link>
      </div>
      <Suspense fallback={<Loader />}>
        <Board />
      </Suspense>
    </main>
  );
}

async function Board() {
  const [t, ctx] = await Promise.all([
    getTranslations("Projects"),
    requireWorkspaceContext(),
  ]);
  const board = await getBoard(ctx);
  const empty = Object.values(board).every((cards) => !cards.length);
  const workInProgress = reservingStatuses.some(
    (status) => board[status].length,
  );
  return (
    <>
      {!workInProgress && <EmptyState kind="projects" />}
      {/* An empty board has nothing to move. */}
      {!empty && (
        <>
          <p className="text-small text-ink-muted">{t("dragHint")}</p>
          <ProjectBoard board={board} />
        </>
      )}
    </>
  );
}
