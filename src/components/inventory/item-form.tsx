"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import {
  createItemAction,
  updateItemAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { LabeledInput } from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Label, Legend } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { inputGridStyle } from "@/components/ui/styles";
import type { CategoryField } from "@/server/inventory/categories";
import type { Item } from "@/server/inventory/items";
import { isItemUnit, itemUnits, type ItemUnit } from "@/lib/units";

import { ColorPicker } from "./color-picker";
import { FieldInputs, sentFieldValues } from "./field-inputs";
import { InventoryFormError } from "./form-status";

const initialState: FormState = { error: null };

/** An item as its edit form starts from it. */
export type EditableItem = Pick<
  Item,
  "id" | "name" | "unit" | "gramsPerSkein" | "metersPerSkein"
>;

type ItemFormProps =
  | {
      /** Adding an item to this category, with its default variant's details. */
      mode: "create";
      categoryId: string;
      fields: CategoryField[];
      suggestions: Record<string, string[]>;
    }
  | {
      /** Editing one, in a dialog. */
      mode: "edit";
      item: EditableItem;
      onSaved: () => void;
    };

/** An item's name, unit and skein size; when adding one, also its details. */
export function ItemForm(props: ItemFormProps) {
  const t = useTranslations("Inventory");
  const [state, action, pending] = useSaveAction(
    props.mode === "create"
      ? createItemAction
      : async (previous: FormState, form: FormData) => {
          const next = await updateItemAction(previous, form);
          if (next.saved) props.onSaved();
          return next;
        },
    initialState,
    "save-failed",
  );
  const item = props.mode === "edit" ? props.item : undefined;
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = inputMessages(
    state.fieldErrors,
    useTranslations("Inventory.errors"),
  );
  const sentUnit = sent.value("unit");
  const [unit, setUnit] = useState<ItemUnit>(
    sentUnit && isItemUnit(sentUnit) ? sentUnit : (item?.unit ?? "skein"),
  );
  const unitId = useId();
  const hintId = useId();

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-5"
    >
      {props.mode === "create" ? (
        <input type="hidden" name="categoryId" value={props.categoryId} />
      ) : (
        <input type="hidden" name="id" value={props.item.id} />
      )}
      <LabeledInput
        label={t("item.name")}
        name="name"
        placeholder={t("item.namePlaceholder")}
        defaultValue={sent.value("name") ?? item?.name}
        error={errors.name}
        required
      />
      {props.mode === "create" && (
        <ColorPicker defaultValue={sent.value("color")} error={errors.color} />
      )}
      <div className="flex flex-col gap-space-2">
        <Label htmlFor={unitId}>{t("item.unit")}</Label>
        <NativeSelect
          id={unitId}
          name="unit"
          value={unit}
          onChange={(event) => setUnit(event.target.value as ItemUnit)}
          className="w-full"
        >
          {itemUnits.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {t(`unitNames.${option}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {unit === "skein" && (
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
              defaultValue={
                sent.value("gramsPerSkein") ?? item?.gramsPerSkein ?? ""
              }
              error={errors.gramsPerSkein}
              aria-describedby={hintId}
            />
            <LabeledInput
              label={t("item.metersPerSkein")}
              name="metersPerSkein"
              number={{ marker: t("unitMarkers.meter"), example: 137.5 }}
              defaultValue={
                sent.value("metersPerSkein") ?? item?.metersPerSkein ?? ""
              }
              error={errors.metersPerSkein}
              aria-describedby={hintId}
            />
          </div>
          <p id={hintId} className="text-caption text-ink-muted">
            {t("item.perSkeinHint")}
          </p>
        </div>
      )}
      {props.mode === "create" && props.fields.length > 0 && (
        <fieldset className="flex flex-col gap-space-3">
          <Legend className="mb-space-3">{t("item.details")}</Legend>
          <FieldInputs
            fields={props.fields}
            values={sentFieldValues(sent)}
            suggestions={props.suggestions}
            errors={errors}
          />
        </fieldset>
      )}
      <InventoryFormError code={state.error} />
      {props.mode === "create" ? (
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? t("item.creating") : t("item.create")}
          </Button>
        </div>
      ) : (
        <DialogFooter>
          <Button type="submit" disabled={pending}>
            {pending ? t("item.saving") : t("item.save")}
          </Button>
          <DialogClose render={<Button type="button" variant="outline" />}>
            {t("stock.cancel")}
          </DialogClose>
        </DialogFooter>
      )}
    </form>
  );
}
