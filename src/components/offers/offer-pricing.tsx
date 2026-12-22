import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import { EmptyStateInline } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { linkStyle, listStyle } from "@/components/ui/styles";
import type { Currency } from "@/lib/currencies";
import { fromMinorUnits, moneyFormat } from "@/lib/money";
import type {
  MaterialCost,
  OfferPricing as Pricing,
} from "@/server/offers/pricing";

/**
 * An offer's price estimate: what its materials cost, the hours a piece
 * takes and where they come from, the hourly rate and markup, and the
 * cost to make and suggested price they add up to.
 */
export function OfferPricing({
  pricing,
  currency,
  hasPattern,
}: {
  pricing: Pricing;
  currency: Currency;
  /** Whether the offer is made from a pattern, whose materials it counts. */
  hasPattern: boolean;
}) {
  const t = useTranslations("Offers.pricing");
  const format = useFormatter();
  const headingId = useId();
  const money = (minorUnits: number) =>
    format.number(fromMinorUnits(minorUnits, currency), moneyFormat(currency));
  const { inputs } = pricing;

  const facts = [
    { term: t("materialCost"), value: money(inputs.materialCost) },
    {
      term: t("hours"),
      value:
        pricing.hours === null
          ? t("noHours")
          : `${t("hoursValue", { hours: pricing.hours })} · ${
              pricing.hoursSource === "projects"
                ? t("hoursFrom.projects", {
                    count: inputs.estimatedHours?.projects ?? 0,
                  })
                : t(`hoursFrom.${pricing.hoursSource!}`)
            }`,
    },
    {
      term: t("hourlyRate"),
      value:
        pricing.hourlyRate === null
          ? t.rich("noRate", {
              link: (chunks) => (
                <Link href="/settings" className={linkStyle}>
                  {chunks}
                </Link>
              ),
            })
          : `${money(pricing.hourlyRate)} · ${t(`rateFrom.${pricing.rateSource!}`)}`,
    },
    {
      term: t("markup"),
      value: t("markupValue", { markup: inputs.materialsMarkup }),
    },
    {
      term: t("costToMake"),
      value:
        pricing.costToMake === null
          ? t("needsHoursAndRate")
          : money(pricing.costToMake),
    },
    {
      term: t("suggestedPrice"),
      value:
        pricing.suggestedPrice === null ? (
          t("needsHoursAndRate")
        ) : (
          <strong className="font-semibold">
            {money(pricing.suggestedPrice)}
          </strong>
        ),
    },
  ];

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-space-3">
      <div className="flex flex-col gap-space-1">
        <h2 id={headingId} className="text-title-md">
          {t("title")}
        </h2>
        <p className="text-small text-ink-muted">{t("hint")}</p>
      </div>
      <FactList facts={facts} />
      <div className="flex flex-col gap-space-2">
        <h3 className="text-title-sm">{t("materials")}</h3>
        {!hasPattern ? (
          <EmptyStateInline>{t("noPattern")}</EmptyStateInline>
        ) : pricing.materials.length ? (
          <ul className={listStyle}>
            {pricing.materials.map((material) => (
              <MaterialLine
                key={material.id}
                material={material}
                money={money}
              />
            ))}
          </ul>
        ) : (
          <EmptyStateInline>{t("noMaterials")}</EmptyStateInline>
        )}
      </div>
    </section>
  );
}

/** One of the pattern's slots: what it takes of what, and what that costs. */
function MaterialLine({
  material,
  money,
}: {
  material: MaterialCost;
  money: (minorUnits: number) => string;
}) {
  const t = useTranslations();
  const { pricedBy } = material;
  const item =
    pricedBy &&
    (pricedBy.variant
      ? t("Offers.pricing.itemVariant", {
          item: pricedBy.item,
          variant: pricedBy.variant,
        })
      : t("Offers.pricing.typical", { item: pricedBy.item }));
  const amount =
    item && material.quantity !== null && material.unit
      ? t("Offers.pricing.slot", {
          quantity: t(`Inventory.units.${material.unit}`, {
            count: material.quantity,
          }),
          item,
        })
      : item;

  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-space-3 gap-y-space-1 px-space-4 py-space-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium break-words">{material.label}</span>
        {amount && <span className="text-small text-ink-muted">{amount}</span>}
        {material.unboughtVariant && (
          <span className="text-small text-ink-muted">
            {t("Offers.pricing.unboughtVariant", {
              variant: material.unboughtVariant,
            })}
          </span>
        )}
        {material.unpriced && (
          <span className="text-small text-ink-muted">
            {t(`Offers.pricing.unpriced.${material.unpriced}`)}
          </span>
        )}
      </div>
      {material.cost !== null && (
        <span className="tabular-nums">{money(material.cost)}</span>
      )}
    </li>
  );
}
