"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";

import { EmptyStateInline } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import type { ViewedLink } from "@/lib/pattern-links";
import { cn } from "@/lib/utils";
import type { PatternAttachment } from "@/server/patterns/attachments";

import { LinkList, LinkVideo } from "./link-list";
import { AttachmentLists } from "./pattern-files";

/**
 * The column beside a pattern: its `cover`, its files and links, then
 * `children`. A video among the links plays at the top of it, and stays in
 * view there while the pattern is read.
 */
export function PatternAside({
  patternId,
  attachments,
  links,
  cover,
  children,
}: {
  patternId: string;
  attachments: PatternAttachment[];
  links: ViewedLink[];
  cover: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("Patterns");
  const [playing, setPlaying] = useState<ViewedLink>();
  const asideRef = useRef<HTMLElement>(null);

  function closeVideo() {
    // Back to the button that opened it: the one to close it goes.
    asideRef.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.focus();
    setPlaying(undefined);
  }

  return (
    <aside
      ref={asideRef}
      aria-label={t("pattern.about")}
      className={cn(
        "flex min-w-0 flex-col gap-space-5 print:hidden",
        // What gets the focus never stops under the video.
        playing && "lg:[&_:is(a,button)]:scroll-mt-80",
      )}
    >
      {playing && (
        <section
          aria-label={playing.title}
          // On the page's own ground: the column scrolls away under it.
          className="sticky top-0 z-10 hidden flex-col gap-space-2 bg-surface-ground pb-space-2 lg:flex"
        >
          <LinkVideo link={playing} onClose={closeVideo} />
        </section>
      )}
      {cover}
      <Panel title={t("files.withLinks")}>
        {!attachments.length && !links.length && (
          <EmptyStateInline>{t("files.noneNorLinks")}</EmptyStateInline>
        )}
        <AttachmentLists
          attachments={attachments}
          pdfHref={(id) => `/patterns/${patternId}/files/${id}`}
          inPanel
        />
        {links.length > 0 && (
          <LinkList
            links={links}
            playing={playing}
            onPlay={setPlaying}
            inPanel
          />
        )}
      </Panel>
      {children}
    </aside>
  );
}
