"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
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
import { isItemUnit, type ItemUnit } from "@/lib/units";
import type { Item } from "@/server/inventory/items";

import { InventoryFormError } from "./form-status";
import { SkeinSizeInputs, UnitSelect } from "./measure-inputs";

const initialState: FormState = { error: null };

/** An item as its edit form starts from it. */
export type EditableItem = Pick<
  Item,
  "id" | "name" | "unit" | "gramsPerSkein" | "metersPerSkein"
>;

/** Edits an item's name, unit and skein size, in a dialog. */
export function ItemForm({
  item,
  onSaved,
}: {
  item: EditableItem;
  onSaved: () => void;
}) {
  const t = useTranslations("Inventory");
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await updateItemAction(previous, form);
      if (next.saved) onSaved();
      return next;
    },
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = inputMessages(
    state.fieldErrors,
    useTranslations("Inventory.errors"),
  );
  const sentUnit = sent.value("unit");
  const [unit, setUnit] = useState<ItemUnit>(
    isItemUnit(sentUnit) ? sentUnit : item.unit,
  );

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-5"
    >
      <input type="hidden" name="id" value={item.id} />
      <LabeledInput
        label={t("item.name")}
        name="name"
        placeholder={t("item.namePlaceholder")}
        defaultValue={sent.value("name") ?? item.name}
        error={errors.name}
        required
      />
      <UnitSelect
        name="unit"
        value={unit}
        onChange={(event) => setUnit(event.target.value as ItemUnit)}
      />
      {unit === "skein" && (
        <SkeinSizeInputs
          grams={sent.value("gramsPerSkein") ?? item.gramsPerSkein ?? ""}
          meters={sent.value("metersPerSkein") ?? item.metersPerSkein ?? ""}
          errors={errors}
        />
      )}
      <InventoryFormError code={state.error} />
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? t("item.saving") : t("item.save")}
        </Button>
        <DialogClose render={<Button type="button" variant="outline" />}>
          {t("stock.cancel")}
        </DialogClose>
      </DialogFooter>
    </form>
  );
}
