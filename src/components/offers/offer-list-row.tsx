import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { SectionIcon } from "@/components/app/section-icon";
import { StoredImage } from "@/components/app/stored-image";
import { Pill } from "@/components/ui/pill";
import {
  cardStyle,
  itemLinkStyle,
  photoFrameStyle,
} from "@/components/ui/styles";
import type { Currency } from "@/lib/currencies";
import { fromMinorUnits, moneyFormat } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { BrowsedOffer } from "@/server/offers/browse";

/**
 * An offer in the list of offers: its cover, or else the offers icon, its
 * name and listed price, and how many finished pieces are ready to sell.
 */
export function OfferListRow({
  offer,
  currency,
}: {
  offer: BrowsedOffer;
  currency: Currency;
}) {
  const t = useTranslations("Offers");
  const format = useFormatter();
  const meta = [
    ...(offer.finishedStock ? [] : [t("madeToOrder")]),
    ...(offer.archived ? [t("archived")] : []),
  ];
  return (
    <li
      className={cn(
        cardStyle,
        "flex items-center gap-space-4 rounded-card-sm px-space-5 py-space-4",
      )}
    >
      <span
        className={cn(
          photoFrameStyle(false),
          "flex w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface-track",
        )}
      >
        {offer.coverId ? (
          <StoredImage
            fileId={offer.coverId}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <SectionIcon section="offers" className="size-5" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-space-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-space-3 gap-y-0.5">
          <Link
            href={`/offers/${offer.id}`}
            className={cn(itemLinkStyle, "min-w-0 font-heading text-title-sm")}
          >
            {offer.name}
          </Link>
          {offer.listedPrice === null ? (
            <span className="text-small text-ink-muted">{t("noPrice")}</span>
          ) : (
            <span className="font-medium tabular-nums">
              {format.number(
                fromMinorUnits(offer.listedPrice, currency),
                moneyFormat(currency),
              )}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-space-2 text-small text-ink-muted">
          {offer.finishedStock > 0 && (
            <Pill tone="calm">
              {t("inStock", { count: offer.finishedStock })}
            </Pill>
          )}
          {meta.length > 0 && <span>{meta.join(" · ")}</span>}
        </div>
      </div>
    </li>
  );
}
