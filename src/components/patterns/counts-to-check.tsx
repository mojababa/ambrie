import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { Pill } from "@/components/ui/pill";

/** How many rows' stitches don't add up to their count, if any. */
export function CountsToCheck({ count }: { count: number }) {
  const t = useTranslations("Patterns.instructions");
  if (!count) return null;
  return (
    <Pill
      tone="low"
      className="inline-flex items-center gap-space-1 self-start"
    >
      <CircleAlert aria-hidden className="size-3.5 shrink-0" />
      {t("countsToCheck", { count })}
    </Pill>
  );
}
