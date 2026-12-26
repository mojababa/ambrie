"use client";

import { Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo, useId } from "react";

import {
  moneyHints,
  NumberInput,
  RefusalMessage,
} from "@/components/forms/inputs";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Currency } from "@/lib/currencies";
import { hasAmount, stepAmount } from "@/lib/restock";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";
import type { CategoryField } from "@/server/inventory/categories";

import { FieldLine } from "./field-values";
import { LowStockBadge } from "./low-stock-badge";
import { useFormatAmount } from "./use-format-amount";
import { useFullName, VariantName } from "./variant-parts";
import { VariantPicture } from "./variant-picture";

/** What a variant's amount is sent under. */
export const quantityName = (variantId: string) => `quantity.${variantId}`;
/** What its price is sent under. */
export const priceName = (variantId: string) => `totalPrice.${variantId}`;

/**
 * A variant to restock: what it is and what's on hand, with how much was
 * bought and, once there's an amount, what it cost. Memoized, as typing in
 * one row renders the whole list again.
 */
export const RestockRow = memo(function RestockRow({
  variant,
  fields,
  currency,
  quantity,
  price,
  onEnter,
  quantityError,
  priceError,
  hidden,
}: {
  variant: BrowsedVariant;
  /** Its category's. */
  fields: CategoryField[];
  currency: Currency;
  /** What's typed in its inputs. */
  quantity: string;
  price: string;
  /** Called with an input's name and what's typed in it. */
  onEnter: (name: string, text: string) => void;
  /** Why the server refused them, if it did: the messages. */
  quantityError?: string;
  priceError?: string;
  /** Out of sight, but still in the form. */
  hidden: boolean;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  const id = useId();
  const { item } = variant;
  const formatAmount = useFormatAmount();
  const name = useFullName(variant);
  const added = hasAmount(quantity, locale);
  const priceLabel = t("stock.totalPrice", { currency });
  const step = (by: 1 | -1) =>
    onEnter(quantityName(variant.id), stepAmount(quantity, by, locale));

  return (
    <li
      hidden={hidden}
      className={cn(
        // The line on its right parts the two columns. The list cuts off the
        // lines at its own edges.
        "@container -mb-px flex min-w-0 flex-wrap items-center gap-x-space-4 gap-y-space-3 border-b px-space-4 py-space-3 shadow-[1px_0_0_var(--border)] transition-colors duration-motion-fast ease-settle",
        // Focused, an input isn't left under the bar with Save.
        "[&_:is(input,button)]:scroll-mb-28",
        added && "bg-pink-tint",
      )}
    >
      <div className="flex min-w-0 flex-[1_1_260px] items-center gap-space-4">
        <VariantPicture
          photo={variant.photoId}
          name={name}
          color={variant.color}
          placeholder={variant.category.placeholder}
          className={cn(
            "w-16 shrink-0 rounded-md",
            // Its own ground is the row's once there's an amount.
            added && "bg-surface-card",
          )}
        />
        {/* What's on hand has a column of its own where there's room. */}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-small text-ink-secondary @2xl:flex-row @2xl:items-center @2xl:gap-space-4">
          <div className="flex min-w-0 flex-col gap-0.5 @2xl:flex-[4_1_0]">
            <p className="flex flex-wrap items-center gap-x-space-2 text-body font-semibold text-ink">
              <span className="min-w-0 break-words">
                <VariantName variant={variant} />
              </span>
              {variant.lowStock && <LowStockBadge />}
            </p>
            {item.hasVariations && <p className="break-words">{item.name}</p>}
            <FieldLine fields={fields} values={variant.fieldValues} />
          </div>
          <p className="min-w-0 @2xl:flex-[3_1_0]">
            {t("onHand", { quantity: formatAmount(variant.onHand, item) })}
          </p>
        </div>
      </div>
      <div className="flex w-full flex-col gap-space-3 sm:w-64">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-space-2">
            {countedOneByOne(item.unit) && (
              <Button
                variant="outline"
                size="icon"
                aria-label={t("restock.fewer", { variant: name })}
                // Not `disabled`, which would drop the focus at 0.
                aria-disabled={!quantity.trim()}
                onClick={() => step(-1)}
                className="aria-disabled:cursor-default aria-disabled:opacity-50"
              >
                <Minus aria-hidden />
              </Button>
            )}
            <NumberInput
              name={quantityName(variant.id)}
              marker={t(`unitMarkers.${item.unit}`)}
              placeholder="0"
              value={quantity}
              onChange={(event) =>
                onEnter(quantityName(variant.id), event.target.value)
              }
              aria-label={t("restock.forVariant", {
                label: t("stock.quantity", {
                  unit: t(`unitNames.${item.unit}`).toLocaleLowerCase(locale),
                }),
                variant: name,
              })}
              aria-invalid={quantityError ? true : undefined}
              aria-describedby={quantityError && `${id}-quantity-error`}
              className="min-w-0 flex-1"
            />
            {countedOneByOne(item.unit) && (
              <Button
                variant="outline"
                size="icon"
                aria-label={t("restock.more", { variant: name })}
                onClick={() => step(1)}
              >
                <Plus aria-hidden />
              </Button>
            )}
          </div>
          {/* Across the row's width, not only the input's. */}
          <RefusalMessage id={`${id}-quantity-error`} error={quantityError} />
        </div>
        {added && (
          <div className="flex flex-col gap-space-2">
            <Label htmlFor={`${id}-price`}>{priceLabel}</Label>
            <NumberInput
              id={`${id}-price`}
              name={priceName(variant.id)}
              {...moneyHints(currency)}
              value={price}
              onChange={(event) =>
                onEnter(priceName(variant.id), event.target.value)
              }
              aria-label={t("restock.forVariant", {
                label: priceLabel,
                variant: name,
              })}
              error={priceError}
            />
          </div>
        )}
      </div>
    </li>
  );
});

/** Whether it's bought one by one: 500 grams would take 500 taps. */
const countedOneByOne = (unit: BrowsedVariant["item"]["unit"]) =>
  unit === "skein" || unit === "piece";
