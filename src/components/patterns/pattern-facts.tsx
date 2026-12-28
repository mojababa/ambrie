import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import type { Pattern } from "@/server/patterns/patterns";

type Facts = Pick<Pattern, "difficulty" | "estimatedHours">;

/** A pattern's difficulty and estimated hours in one line, those it has. */
export function PatternFacts({
  pattern,
  className,
}: {
  pattern: Facts;
  className?: string;
}) {
  const t = useTranslations("Patterns");
  const facts = [
    ...(pattern.difficulty ? [t(`difficulties.${pattern.difficulty}`)] : []),
    ...(pattern.estimatedHours !== null
      ? [t("hours", { count: pattern.estimatedHours })]
      : []),
  ];
  if (!facts.length) return null;
  return <p className={cn("text-ink-muted", className)}>{facts.join(" · ")}</p>;
}
