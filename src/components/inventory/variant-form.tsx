"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import {
  addVariantAction,
  updateVariantAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { CheckedInput } from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CategoryField } from "@/server/inventory/categories";
import type { Variant } from "@/server/inventory/items";

import { ColorPicker } from "./color-picker";
import { FieldInputs, sentFieldValues } from "./field-inputs";
import { InventoryFormError } from "./form-status";

const initialState: FormState = { error: null };

/** A variant as its edit form starts from it. */
export type EditableVariant = Pick<
  Variant,
  "id" | "name" | "color" | "fieldValues" | "notes"
>;

/** Adds a variant to an item, or edits one, in a dialog. */
export function VariantForm({
  target,
  fields,
  suggestions,
  onSaved,
}: {
  target:
    | { itemId: string; defaultFieldValues: Record<string, string> }
    | { variant: EditableVariant };
  fields: CategoryField[];
  suggestions: Record<string, string[]>;
  onSaved: () => void;
}) {
  const t = useTranslations("Inventory");
  const adding = "itemId" in target;
  const variant = adding ? undefined : target.variant;
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await (adding ? addVariantAction : updateVariantAction)(
        previous,
        form,
      );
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
  const ids = { name: useId(), notes: useId() };

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-4"
    >
      {adding ? (
        <input type="hidden" name="itemId" value={target.itemId} />
      ) : (
        <input type="hidden" name="id" value={target.variant.id} />
      )}
      <div className="flex flex-col gap-space-2">
        <Label htmlFor={ids.name}>{t("variants.name")}</Label>
        <CheckedInput
          id={ids.name}
          name="name"
          defaultValue={sent.value("name") ?? variant?.name}
          placeholder={t("variants.namePlaceholder")}
          error={errors.name}
        />
      </div>
      <ColorPicker
        defaultValue={sent.value("color") ?? variant?.color}
        error={errors.color}
      />
      <FieldInputs
        fields={fields}
        values={
          sentFieldValues(sent) ??
          (adding ? target.defaultFieldValues : target.variant.fieldValues)
        }
        suggestions={suggestions}
        errors={errors}
      />
      {variant && (
        <div className="flex flex-col gap-space-2">
          <Label htmlFor={ids.notes}>{t("variants.notes")}</Label>
          <Textarea
            id={ids.notes}
            name="notes"
            rows={4}
            defaultValue={sent.value("notes") ?? variant.notes}
            placeholder={t("variants.notesPlaceholder")}
          />
        </div>
      )}
      <InventoryFormError code={state.error} />
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {adding
            ? pending
              ? t("variants.adding")
              : t("variants.add")
            : pending
              ? t("item.saving")
              : t("item.save")}
        </Button>
        <DialogClose render={<Button type="button" variant="outline" />}>
          {t("stock.cancel")}
        </DialogClose>
      </DialogFooter>
    </form>
  );
}
