import { useTranslations } from "next-intl";

import { Pill } from "@/components/ui/pill";
import type { PatternDifficulty } from "@/lib/patterns";
import { cn } from "@/lib/utils";
import type { Pattern } from "@/server/patterns/patterns";

type Facts = Pick<Pattern, "difficulty" | "estimatedHours">;

/** Each difficulty's ground: the design's, which are the hobbies' tints. */
const difficultyStyles: Record<PatternDifficulty, string> = {
  beginner: "bg-hobby-cross-stitch-tint",
  easy: "bg-hobby-knitting-tint",
  intermediate: "bg-hobby-sewing-tint",
  experienced: "bg-hobby-crochet-tint",
};

/** A pattern's difficulty and estimated hours in one line, those it has. */
export function PatternFacts({
  pattern: { difficulty, estimatedHours },
  className,
}: {
  pattern: Facts;
  className?: string;
}) {
  const t = useTranslations("Patterns");
  if (!difficulty && estimatedHours === null) return null;
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-space-2 gap-y-space-1 text-ink-muted",
        className,
      )}
    >
      {difficulty && (
        <Pill tone="calm" className={difficultyStyles[difficulty]}>
          {t(`difficulties.${difficulty}`)}
        </Pill>
      )}
      {estimatedHours !== null && (
        <span>{t("hours", { count: estimatedHours })}</span>
      )}
    </p>
  );
}
