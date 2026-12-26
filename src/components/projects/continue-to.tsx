"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ContinuePoint } from "@/server/projects/progress";

import { bookmarkHref } from "./bookmark-link";

const choiceStyle =
  "flex min-h-control flex-col justify-center rounded-lg border px-3 py-2 hover:bg-muted";

/**
 * Takes the maker to where they stopped: straight to the bookmark when
 * there is one, or to a choice of them when there are several. With
 * `projectId`, the project all the bookmarks are in, it opens that project
 * when there are none, and offers it among several; without, there's
 * nothing when there are none.
 */
export function ContinueTo({
  bookmarks,
  projectId,
  className,
  children,
}: {
  bookmarks: ContinuePoint[];
  projectId?: string;
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("Home");
  const [open, setOpen] = useState(false);
  const projectHref = projectId && `/projects/${projectId}`;

  if (bookmarks.length < 2) {
    const [only] = bookmarks;
    const href = only ? bookmarkHref(only.projectId, only.partId) : projectHref;
    return href ? (
      <Link href={href} className={className}>
        {children}
      </Link>
    ) : null;
  }
  return (
    // Closed on the way out: the page is kept as it was while hidden, and
    // comes back with it.
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={className}>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("continueTitle")}</DialogTitle>
          <DialogDescription>{t("continueIntro")}</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          {bookmarks.map((point) => (
            <li key={point.partId}>
              <BookmarkLink point={point} onClick={() => setOpen(false)} />
            </li>
          ))}
          {projectHref && (
            <li>
              <Link
                href={projectHref}
                onClick={() => setOpen(false)}
                className={choiceStyle}
              >
                <span className="font-medium">{t("openProject")}</span>
              </Link>
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** A bookmark to continue from: its project, its part, and where in it. */
function BookmarkLink({
  point,
  onClick,
}: {
  point: ContinuePoint;
  onClick: () => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const part =
    point.instance === null
      ? point.partName
      : t("Projects.project.instance", {
          name: point.partName,
          number: point.instance,
        });
  const { row, stitch } = point.bookmark;
  return (
    <Link
      href={bookmarkHref(point.projectId, point.partId)}
      onClick={onClick}
      className={choiceStyle}
    >
      <span className="font-medium break-words">
        {t("Home.part", { project: point.projectName, part })}
      </span>
      <span className="text-sm text-muted-foreground">
        {stitch === null
          ? t("Home.afterRow", { row: format.number(row + 1) })
          : t("Home.atStitch", {
              row: format.number(row + 1),
              stitch: format.number(stitch + 1),
            })}
      </span>
    </Link>
  );
}
