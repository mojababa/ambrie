"use client";

import { useTranslations } from "next-intl";

import { Notice } from "@/components/ui/notice";
import type { Shortfall } from "@/server/projects/materials";

import { supplyName } from "./supply-name";

/**
 * Warns of the variants a change left the project short of: reserved all
 * the same, so this says what to buy, not what went wrong.
 */
export function ShortfallWarning({
  shortfalls,
}: {
  shortfalls: Shortfall[] | undefined;
}) {
  const t = useTranslations();
  if (!shortfalls?.length) return null;
  return (
    <Notice tone="low">
      <div className="flex flex-col gap-space-1">
        <p className="font-semibold">{t("Projects.shortfall.title")}</p>
        <ul>
          {shortfalls.map((shortfall) => (
            <li key={shortfall.id}>
              {t("Projects.shortfall.entry", {
                name: supplyName(shortfall),
                quantity: t(`Inventory.units.${shortfall.unit}`, {
                  count: shortfall.short,
                }),
              })}
            </li>
          ))}
        </ul>
        <p>{t("Projects.shortfall.hint")}</p>
      </div>
    </Notice>
  );
}
