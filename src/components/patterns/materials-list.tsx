import { useTranslations } from "next-intl";

import type { MaterialSlot } from "@/server/patterns/materials";

/** A pattern's material slots, in order. */
export function MaterialsList({ slots }: { slots: MaterialSlot[] }) {
  return (
    <ul className="flex max-w-2xl flex-col divide-y print:block print:max-w-none">
      {slots.map((slot) => (
        <li
          key={slot.id}
          className="break-inside-avoid py-space-3 first:pt-0 last:pb-0"
        >
          <SlotText slot={slot} />
        </li>
      ))}
    </ul>
  );
}

/**
 * A slot as read: its label and quantity, then its kind of material,
 * description and suggestion, e.g. "Colour A – main · 100 grams" over
 * "Yarn · DK cotton · Suggested: Cotton DK · Rose".
 */
export function SlotText({ slot }: { slot: MaterialSlot }) {
  const t = useTranslations("Patterns.materials");
  const tUnits = useTranslations("Inventory.units");
  const named = (ref: { name: string; archived: boolean }) =>
    ref.archived ? t("archived", { name: ref.name }) : ref.name;
  const suggestion =
    slot.suggestedItem &&
    (slot.suggestedVariant
      ? t("itemVariant", {
          item: named(slot.suggestedItem),
          variant: named(slot.suggestedVariant),
        })
      : named(slot.suggestedItem));
  const details = [
    named(slot.category),
    slot.description,
    suggestion && t("suggested", { name: suggestion }),
  ].filter(Boolean);

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <p className="flex flex-wrap justify-between gap-x-space-3">
        <span className="min-w-0 font-medium break-words">{slot.label}</span>
        <span className="tabular-nums">
          {tUnits(slot.unit, { count: slot.quantity })}
        </span>
      </p>
      <p className="text-small break-words text-ink-muted">
        {details.join(" · ")}
      </p>
    </div>
  );
}
