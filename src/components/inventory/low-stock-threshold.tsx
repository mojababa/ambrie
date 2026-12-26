"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import {
  setLowStockThresholdAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { NumberInput } from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { editableNumber } from "@/lib/money";
import { quantityDigits, type ItemUnit } from "@/lib/units";
import type { Variant } from "@/server/inventory/items";

import { InventoryFormError, SavedNotice } from "./form-status";

const initialState: FormState = { error: null };

/**
 * What an input for a variant's threshold says of its category's default,
 * which applies when it's left blank: as its placeholder, if there is one,
 * and in its hint.
 */
export function useThresholdDefault(
  categoryDefault: number | null,
  unit: ItemUnit,
) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  if (categoryDefault === null) return { hint: t("threshold.hintNoDefault") };
  return {
    placeholder: editableNumber(categoryDefault, locale, {
      max: quantityDigits,
    }),
    hint: t("threshold.hintInherited", {
      quantity: t(`units.${unit}`, { count: categoryDefault }),
    }),
  };
}

/**
 * Sets when a variant's low-stock alert goes off: its own threshold, or
 * blank for its category's default.
 */
export function LowStockThreshold({
  variant,
  unit,
  categoryDefault,
}: {
  variant: Variant;
  unit: ItemUnit;
  categoryDefault: number | null;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  const [state, action, pending] = useSaveAction(
    setLowStockThresholdAction,
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = inputMessages(
    state.fieldErrors,
    useTranslations("Inventory.errors"),
  );
  const inputId = useId();
  const hintId = useId();
  const inherited = useThresholdDefault(categoryDefault, unit);

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-2"
    >
      <input type="hidden" name="id" value={variant.id} />
      <Label htmlFor={inputId}>{t("threshold.label")}</Label>
      <div className="flex flex-wrap items-start gap-space-2">
        <NumberInput
          id={inputId}
          name="threshold"
          marker={t(`unitMarkers.${unit}`)}
          error={errors.threshold}
          defaultValue={
            sent.value("threshold") ??
            (variant.lowStockThreshold === null
              ? ""
              : editableNumber(variant.lowStockThreshold, locale, {
                  max: quantityDigits,
                }))
          }
          {...(inherited.placeholder && {
            placeholder: inherited.placeholder,
          })}
          aria-describedby={hintId}
          className="max-w-xs min-w-40 flex-1"
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t("item.saving") : t("item.save")}
        </Button>
      </div>
      <p id={hintId} className="text-caption text-ink-muted">
        {variant.effectiveThreshold === null
          ? t("threshold.none")
          : t("threshold.current", {
              quantity: t(`units.${unit}`, {
                count: variant.effectiveThreshold,
              }),
            })}{" "}
        {inherited.hint}
      </p>
      <InventoryFormError code={state.error} />
      <SavedNotice saved={state.saved} />
    </form>
  );
}
