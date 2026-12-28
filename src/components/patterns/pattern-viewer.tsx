"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import type { ViewedLink } from "@/lib/pattern-links";
import { cn } from "@/lib/utils";

import { LinkList, LinkVideo } from "./link-list";

/**
 * A project (`children`) with its pattern's links. On wide screens, a video
 * can play in a panel beside it, so it can be followed while reading.
 */
export function PatternViewer({
  links,
  children,
}: {
  links: ViewedLink[];
  children: React.ReactNode;
}) {
  const t = useTranslations("Patterns.pattern");
  const [playing, setPlaying] = useState<ViewedLink>();

  return (
    <div
      className={cn(
        "flex flex-col gap-space-8",
        playing && "lg:grid lg:grid-cols-2 lg:items-start lg:gap-space-8",
      )}
    >
      <div className="flex max-w-2xl min-w-0 flex-col gap-space-8">
        {children}
        {links.length > 0 && (
          <section className="flex flex-col gap-space-3">
            <h2 className="text-title-md">{t("links")}</h2>
            <LinkList links={links} playing={playing} onPlay={setPlaying} />
          </section>
        )}
      </div>
      {playing && (
        <aside
          aria-label={playing.title}
          className="sticky top-6 hidden flex-col gap-space-2 lg:flex"
        >
          <LinkVideo link={playing} onClose={() => setPlaying(undefined)} />
        </aside>
      )}
    </div>
  );
}
