import Link from "next/link";
import { useTranslations } from "next-intl";

import { SectionIcon } from "@/components/app/section-icon";
import { StoredImage } from "@/components/app/stored-image";
import { cardStyle, itemLinkStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import type { BrowsedPattern } from "@/server/patterns/browse";

import { usePatternFacts } from "./pattern-facts";

/**
 * A pattern in the pattern list, the design system's PatternRow: a small
 * arch thumbnail (its cover, or else the patterns icon), its name, and its
 * facts and what it holds in one line. The text goes under the thumbnail
 * where there's no room beside it.
 */
export function PatternListRow({ pattern }: { pattern: BrowsedPattern }) {
  const t = useTranslations("Patterns");
  const meta = [
    ...usePatternFacts(pattern),
    ...pattern.contents.map((type) => t(`contentTypes.${type}`)),
    ...(pattern.archived ? [t("archived")] : []),
  ];
  return (
    <li
      className={cn(
        cardStyle,
        "flex flex-wrap items-center gap-space-4 rounded-card-sm px-space-5 py-space-4",
      )}
    >
      {/* The arch's size and corners, and the 220px the text needs, are the
          design system's own; none has a token. */}
      <span className="flex h-[54px] w-11 shrink-0 items-center justify-center overflow-hidden rounded-t-[22px] rounded-b-[6px] bg-surface-track">
        {pattern.coverId ? (
          <StoredImage
            fileId={pattern.coverId}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <SectionIcon section="patterns" className="size-5" />
        )}
      </span>
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <Link
          href={`/patterns/${pattern.id}`}
          className={cn(
            itemLinkStyle,
            "max-w-full self-start font-heading text-title-sm",
          )}
        >
          {pattern.name}
        </Link>
        {meta.length > 0 && (
          <p className="text-small text-ink-muted">{meta.join(" · ")}</p>
        )}
      </div>
    </li>
  );
}
