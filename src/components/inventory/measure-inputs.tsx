import { useTranslations } from "next-intl";
import { useId } from "react";

import { LabeledInput } from "@/components/forms/inputs";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { inputGridStyle } from "@/components/ui/styles";
import { itemUnits } from "@/lib/units";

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
