import { useTranslations } from "next-intl";

import type { Pattern } from "@/server/patterns/patterns";

type Facts = Pick<Pattern, "difficulty" | "estimatedHours">;

/** A pattern's difficulty and estimated hours in words, those it has. */
export function usePatternFacts(pattern: Facts): string[] {
  const t = useTranslations("Patterns");
  return [
    ...(pattern.difficulty ? [t(`difficulties.${pattern.difficulty}`)] : []),
    ...(pattern.estimatedHours !== null
      ? [t("hours", { count: pattern.estimatedHours })]
      : []),
  ];
}

/** A pattern's facts in one line, or nothing without any. */
export function PatternFacts({ pattern }: { pattern: Facts }) {
  const facts = usePatternFacts(pattern);
  if (!facts.length) return null;
  return <p className="text-ink-muted">{facts.join(" · ")}</p>;
}
