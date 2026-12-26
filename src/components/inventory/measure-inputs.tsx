import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { LabeledInput } from "@/components/forms/inputs";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { inputGridStyle } from "@/components/ui/styles";
import { itemUnits } from "@/lib/units";
import { cn } from "@/lib/utils";

import type { AmountMeasure } from "./use-format-amount";

/** What a material is counted in. */
export function UnitSelect(
  props: Omit<React.ComponentProps<typeof NativeSelect>, "id" | "className">,
) {
  const t = useTranslations("Inventory");
  const id = useId();
  return (
    <div className="flex flex-col gap-space-2">
      <Label htmlFor={id}>{t("item.unit")}</Label>
      <NativeSelect id={id} className="w-full" {...props}>
        {itemUnits.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {t(`unitNames.${option}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}

/**
 * The grams and metres in one skein, sent as `gramsPerSkein` and
 * `metersPerSkein`, for a material counted in skeins.
 */
export function SkeinSizeInputs({
  grams,
  meters,
  errors = {},
  disabled,
}: {
  /** What each starts with; blank for none. */
  grams: string | number;
  meters: string | number;
  /** The messages of the form's refused inputs. */
  errors?: Partial<Record<string, string>>;
  /** Shown but not changed, nor sent. */
  disabled?: boolean;
}) {
  const t = useTranslations("Inventory");
  const hintId = useId();
  const shared = {
    disabled,
    // An example would look like the material's own size.
    ...(disabled && { placeholder: "" }),
    "aria-describedby": disabled ? undefined : hintId,
  };
  return (
    <div className="flex flex-col gap-space-2">
      <div className={inputGridStyle}>
        <LabeledInput
          label={t("item.gramsPerSkein")}
          name="gramsPerSkein"
          number={{
            marker: t("unitMarkers.gram"),
            example: 100,
            exampleDigits: 0,
          }}
          defaultValue={grams}
          error={errors.gramsPerSkein}
          {...shared}
        />
        <LabeledInput
          label={t("item.metersPerSkein")}
          name="metersPerSkein"
          number={{ marker: t("unitMarkers.meter"), example: 137.5 }}
          defaultValue={meters}
          error={errors.metersPerSkein}
          {...shared}
        />
      </div>
      {!disabled && (
        <p id={hintId} className="text-caption text-ink-muted">
          {t("item.perSkeinHint")}
        </p>
      )}
    </div>
  );
}

/**
 * How much of a material, sent as `name`: one number or, with
 * known grams per skein, full skeins and the grams of a part one, sent as
 * `<name>Grams`.
 */
export function AmountInputs({
  label,
  name,
  measure: { unit, gramsPerSkein },
  start,
  startGrams,
  hint,
  required,
  errors,
  className,
}: {
  /** The label of an amount counted in `unit`, e.g. "Quantity (skeins)". */
  label: (unit: string) => string;
  name: string;
  measure: AmountMeasure;
  /** What each starts with; blank for none. */
  start?: string;
  startGrams?: string;
  hint?: string;
  /** Of the two inputs, either will do: the server asks for one. */
  required?: boolean;
  /** The messages of the form's refused inputs. */
  errors: Partial<Record<string, string>>;
  /** Of the box around two inputs. */
  className?: string;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  const inParts = unit === "skein" && gramsPerSkein !== null;
  return (
    <div className={inParts ? cn(inputGridStyle, className) : undefined}>
      <LabeledInput
        label={label(
          inParts
            ? t("fullSkeins")
            : t(`unitNames.${unit}`).toLocaleLowerCase(locale),
        )}
        name={name}
        number={{
          marker: t(`unitMarkers.${unit}`),
          ...(inParts && { example: 1, exampleDigits: 0 }),
        }}
        defaultValue={start}
        hint={hint}
        required={required && !inParts}
        error={errors[name]}
      />
      {inParts && (
        <PartSkeinInput
          name={`${name}Grams`}
          start={startGrams}
          error={errors[`${name}Grams`]}
        />
      )}
    </div>
  );
}

/** The grams of a part skein. It comes and goes: `start` is as it comes. */
function PartSkeinInput({
  name,
  start,
  error,
}: {
  name: string;
  start?: string;
  error?: string;
}) {
  const t = useTranslations("Inventory");
  const [initial] = useState(start);
  return (
    <LabeledInput
      label={t("partSkein")}
      name={name}
      number={{ marker: t("unitMarkers.gram"), example: 64, exampleDigits: 0 }}
      defaultValue={initial}
      error={error}
    />
  );
}
