import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Panel, PanelRow, panelRowStyle } from "@/components/ui/panel";
import { panelListStyle } from "@/components/ui/styles";
import type { SuggestingPattern } from "@/server/patterns/materials";

/**
 * The patterns that suggest the material of the variant `variantId`, saying
 * which variants they name when it isn't just this one.
 */
export function VariantPatterns({
  patterns,
  variantId,
  className,
}: {
  patterns: SuggestingPattern[];
  variantId: string;
  className?: string;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  return (
    <Panel title={t("patterns.title")} className={className}>
      <ul className={panelListStyle}>
        {patterns.map(({ id, name, variants }) => (
          <li key={id}>
            <Link href={`/patterns/${id}`} className={panelRowStyle}>
              <PanelRow
                name={name}
                details={
                  variants.some((variant) => variant.id !== variantId) &&
                  t("patterns.suggested", {
                    count: variants.length,
                    variants: format.list(
                      variants.map((variant) => variant.name || t("unnamed")),
                    ),
                  })
                }
              />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
