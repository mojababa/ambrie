import Link from "next/link";
import { useTranslations } from "next-intl";

import { EmptyStateInline } from "@/components/ui/empty-state";
import { itemLinkStyle, listStyle } from "@/components/ui/styles";
import type { ItemUnit } from "@/lib/units";
import type { Reservation } from "@/server/projects/materials";

/** The projects reserving a variant, each with how much. */
export function VariantReservations({
  reservations,
  unit,
}: {
  reservations: Reservation[];
  unit: ItemUnit;
}) {
  const t = useTranslations();
  return (
    <section className="flex flex-col gap-space-3">
      <h3 className="text-title-sm">{t("Inventory.reservations.title")}</h3>
      <p className="text-small text-ink-muted">
        {t("Inventory.reservations.hint")}
      </p>
      {reservations.length ? (
        <ul className={listStyle}>
          {reservations.map((reservation) => (
            <li
              key={reservation.projectId}
              className="flex flex-wrap items-baseline justify-between gap-x-space-3 gap-y-space-1 px-space-4 py-space-3"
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
    </section>
  );
}
