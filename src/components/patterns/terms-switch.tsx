import { useTranslations } from "next-intl";

import { terminologies, type Terminology } from "@/lib/notation/terminology";

/** Switches a pattern being read between US and UK stitch terms. */
export function TermsSwitch({
  shown,
  onChange,
}: {
  shown: Terminology;
  onChange: (terminology: Terminology) => void;
}) {
  const t = useTranslations("Patterns.terms");
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="flex flex-wrap gap-0.5 self-end rounded-pill bg-surface-track p-space-1 print:hidden"
    >
      {terminologies.map((terminology) => (
        <button
          key={terminology}
          type="button"
          aria-pressed={terminology === shown}
          onClick={() => onChange(terminology)}
          className="min-h-control cursor-pointer rounded-pill px-space-3 text-small font-semibold text-ink-secondary transition-colors duration-motion-fast ease-settle hover:text-ink aria-pressed:bg-lavender aria-pressed:text-on-accent sm:px-space-4"
        >
          {t(terminology)}
        </button>
      ))}
    </div>
  );
}
