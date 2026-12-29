import { Eye, Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cardStyle, coveringLinkStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import type {
  BrowsedPattern,
  MakingPattern,
  ReadyPattern,
} from "@/server/patterns/browse";

import { CountsToCheck } from "./counts-to-check";
import { PatternCover } from "./pattern-cover";
import { PatternFacts } from "./pattern-facts";

/**
 * A pattern in Ready to make: how often it's been made, and a way to start a
 * project from it, unless it's archived. It opens the pattern's page.
 */
export function ReadyPatternCard({ pattern }: { pattern: ReadyPattern }) {
  const t = useTranslations("Patterns");
  const { id, name, archived, worksInProgress, made } = pattern;
  return (
    <PatternCard
      pattern={pattern}
      href={`/patterns/${id}`}
      hint={t("pattern.preview")}
    >
      <p className="text-small text-ink-secondary">
        {worksInProgress > 0
          ? t("card.onYourHook", { count: worksInProgress })
          : t("card.made", { count: made })}
      </p>
      {!archived && (
        <Link
          href={`/projects/new?pattern=${id}`}
          aria-label={t("card.startProject", { name })}
          className={cn(
            buttonVariants({ variant: "outline" }),
            // Above the name's link, which covers the card.
            "relative mt-auto self-start",
          )}
        >
          <Plus aria-hidden />
          {t("pattern.startProject")}
        </Link>
      )}
    </PatternCard>
  );
}

/**
 * A pattern in In the making: how far it's written, and how many of its
 * stitch counts don't add up. It opens the edit page.
 */
export function MakingPatternCard({ pattern }: { pattern: MakingPattern }) {
  const t = useTranslations("Patterns");
  const { id, parts, rows, countsToCheck } = pattern;
  return (
    <PatternCard pattern={pattern} href={`/patterns/${id}/edit`}>
      <p className="text-small text-ink-secondary">
        {parts > 0
          ? [
              t("card.parts", { count: parts }),
              t("instructions.rowCount", { count: rows }),
            ].join(" · ")
          : t("instructions.none")}
      </p>
      <CountsToCheck count={countsToCheck} />
    </PatternCard>
  );
}

/**
 * What the cards of both views share: the cover, or else the patterns icon,
 * with what the pattern holds on it, its name and its facts, then
 * `children`. The whole card opens `href`, through the one link on its name;
 * a `hint` on the cover, while it's pointed at, says what that is.
 */
function PatternCard({
  pattern,
  href,
  hint,
  children,
}: {
  pattern: BrowsedPattern;
  href: string;
  hint?: string;
  children: ReactNode;
}) {
  const t = useTranslations("Patterns");
  const { name, coverId, contents, archived } = pattern;
  return (
    <li
      className={cn(
        cardStyle,
        "group relative flex min-w-0 flex-col gap-space-3 p-space-3 transition-colors duration-motion-fast ease-settle hover:border-border-strong",
      )}
    >
      <PatternCover coverId={coverId} alt="" loading="lazy">
        {contents.length > 0 && (
          <p className="absolute inset-x-space-2 top-space-2 flex">
            <span className="rounded-md bg-surface-card px-2.5 py-0.5 text-xs font-semibold">
              {contents.map((type) => t(`contentTypes.${type}`)).join(" · ")}
            </span>
          </p>
        )}
        {hint && (
          <span
            aria-hidden
            className="absolute right-space-2 bottom-space-2 flex items-center gap-1.5 rounded-pill bg-ink px-space-3 py-space-1 text-caption font-semibold text-ink-inverse opacity-0 transition-opacity duration-motion-fast ease-settle group-hover:opacity-100 group-has-[h2_a:focus-visible]:opacity-100"
          >
            <Eye className="size-3.5" />
            {hint}
          </span>
        )}
      </PatternCover>
      <div className="flex flex-1 flex-col gap-space-2 px-space-1 pb-space-1">
        <div className="flex flex-col gap-space-1">
          <h2 className="font-heading text-title-sm break-words">
            <Link
              href={href}
              className={cn(
                coveringLinkStyle,
                "transition-colors duration-motion-fast ease-settle group-hover:text-pink-deep",
              )}
            >
              {name}
            </Link>
          </h2>
          <PatternFacts pattern={pattern} className="text-small" />
          {archived && (
            <p className="text-small text-ink-muted">{t("archived")}</p>
          )}
        </div>
        {children}
      </div>
    </li>
  );
}
