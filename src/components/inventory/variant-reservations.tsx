import Link from "next/link";
import { useTranslations } from "next-intl";

import { EmptyStateInline } from "@/components/ui/empty-state";
import { itemLinkStyle } from "@/components/ui/styles";
import type { ItemUnit } from "@/lib/units";
import type { Reservation } from "@/server/ledger/stock";

import { Panel } from "./panel";

/** The projects reserving a variant, each with how much. */
export function VariantReservations({
  reservations,
  unit,
  className,
}: {
  reservations: Reservation[];
  unit: ItemUnit;
  className?: string;
}) {
  const t = useTranslations();
  return (
    <Panel title={t("Inventory.reservations.title")} className={className}>
      <p className="text-small text-ink-muted">
        {t("Inventory.reservations.hint")}
      </p>
      {reservations.length ? (
        <ul className="flex flex-col divide-y border-t">
          {reservations.map((reservation) => (
            <li
              key={reservation.projectId}
              className="flex flex-wrap items-baseline justify-between gap-x-space-3 gap-y-space-1 py-space-3 last:pb-0"
            >
              <Link
                href={`/projects/${reservation.projectId}`}
                className={itemLinkStyle}
              >
                {reservation.projectName}
              </Link>
              <span className="text-small text-ink-muted">
                {t("Inventory.reservations.entry", {
                  status: t(`Projects.statuses.${reservation.status}`),
                  quantity: t(`Inventory.units.${unit}`, {
                    count: reservation.quantity,
                  }),
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyStateInline>{t("Inventory.reservations.none")}</EmptyStateInline>
      )}
    </Panel>
  );
}
