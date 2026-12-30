"use client";

import { ExternalLink, PanelRight, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { itemLinkStyle } from "@/components/ui/styles";
import type { ViewedLink } from "@/lib/pattern-links";
import { cn } from "@/lib/utils";

import { FileName, fileListStyle } from "./pattern-files";

/**
 * A pattern's links, each opening in a new tab. On wide screens a video can
 * also play beside the pattern (`onPlay`), in a `LinkVideo`.
 */
export function LinkList({
  links,
  playing,
  onPlay,
  inPanel = false,
}: {
  links: ViewedLink[];
  /** The one that plays now. */
  playing: ViewedLink | undefined;
  onPlay: (link: ViewedLink) => void;
  inPanel?: boolean;
}) {
  const t = useTranslations("Patterns.pattern");
  return (
    <ul className={fileListStyle(inPanel)}>
      {links.map((link) => (
        <li
          key={link.id}
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-space-3 py-space-2",
            !inPanel && "px-space-4",
          )}
        >
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              itemLinkStyle,
              "flex min-h-control min-w-0 items-center gap-space-3",
            )}
          >
            <FileName icon={ExternalLink} name={link.title} inPanel={inPanel} />
            <span className="sr-only">{t("opensInNewTab")}</span>
          </a>
          {link.embed && (
            <Button
              type="button"
              variant="outline"
              // Only wide screens have room beside the pattern.
              className="hidden aria-pressed:bg-surface-track lg:inline-flex"
              aria-pressed={playing?.id === link.id}
              onClick={() => onPlay(link)}
            >
              <PanelRight aria-hidden />
              {t("watchBeside")}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** A link's video, playing under its title and a button that closes it. */
export function LinkVideo({
  link,
  onClose,
}: {
  link: ViewedLink;
  onClose: () => void;
}) {
  const t = useTranslations("Patterns.pattern");
  return (
    <>
      <div className="flex items-center justify-between gap-space-2">
        <span className="truncate text-small font-medium">{link.title}</span>
        <Button
          type="button"
          variant="text"
          size="icon"
          aria-label={t("closeVideo")}
          onClick={onClose}
        >
          <X aria-hidden />
        </Button>
      </div>
      <iframe
        key={link.id}
        src={link.embed}
        title={link.title}
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        // YouTube refuses to play embeds that send no referrer.
        referrerPolicy="strict-origin-when-cross-origin"
        className="aspect-video w-full rounded-card border"
      />
    </>
  );
}
