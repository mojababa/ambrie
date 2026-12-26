import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Swatch } from "./swatch";

/** One of the row's dots, with its name under it. */
export const dotStyle =
  "flex min-h-control w-18 flex-col items-center gap-space-2 rounded-md p-space-1 text-center text-caption break-words text-ink-muted transition-colors duration-motion-fast ease-settle hover:text-ink";

/**
 * An item's active variants as a row of colour dots, each named and leading
 * to its page, with the one looked at (`currentId`) marked. It ends with
 * `add`, the way to add another.
 */
export function VariantDots({
  variants,
  currentId,
  add,
}: {
  variants: { id: string; label: string; color: string }[];
  currentId: string;
  add?: ReactNode;
}) {
  const t = useTranslations("Inventory.variants");
  return (
    <nav aria-label={t("title")}>
      <ul className="-ml-space-3 flex flex-wrap gap-x-space-1 gap-y-space-3">
        {variants.map(({ id, label, color }) => (
          <li key={id}>
            <Link
              href={`/inventory/variants/${id}`}
              aria-current={id === currentId ? "page" : undefined}
              className={cn(
                dotStyle,
                "group aria-[current=page]:font-semibold aria-[current=page]:text-ink",
              )}
            >
              <Swatch
                color={color}
                className="size-9 rounded-pill ring-offset-2 ring-offset-surface-ground group-aria-[current=page]:ring-2 group-aria-[current=page]:ring-ink"
              />
              <span className="max-w-full">{label}</span>
            </Link>
          </li>
        ))}
        {add && <li>{add}</li>}
      </ul>
    </nav>
  );
}
