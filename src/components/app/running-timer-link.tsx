"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { clock } from "@/lib/work-time";
import type { RunningTimer } from "@/server/projects/work-sessions";

import { useNow } from "./use-now";

/**
 * A link to the project the member's timer runs on, with its time so far.
 * `compact` shows only the time, for the mobile header. Its name is only
 * the project's: a ticking clock would be read out over and over.
 */
export function RunningTimerLink({
  timer,
  compact,
}: {
  timer: RunningTimer;
  compact: boolean;
}) {
  const t = useTranslations("Projects.timer");
  const now = useNow();
  const label = t("runningOn", { name: timer.projectName });
  return (
    <Link
      href={`/projects/${timer.projectId}`}
      title={label}
      className={cn(
        "flex min-h-control min-w-0 items-center gap-2 rounded-lg border bg-surface-track text-sm text-ink hover:bg-surface-track/70",
        compact ? "px-2.5" : "px-3",
      )}
    >
      <span
        aria-hidden
        className="size-2 shrink-0 animate-pulse rounded-full bg-pink"
      />
      <span className="sr-only">{label}</span>
      {!compact && (
        <span aria-hidden className="min-w-0 flex-1 truncate">
          {timer.projectName}
        </span>
      )}
      <span aria-hidden className="tabular-nums">
        {now === null ? "" : clock(now - timer.startedAt.getTime())}
      </span>
    </Link>
  );
}
