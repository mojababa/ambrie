"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import {
  updateVariantAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { CheckedInput } from "@/components/forms/inputs";
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CategoryField } from "@/server/inventory/categories";
import type { Variant } from "@/server/inventory/items";

import { ColorPicker } from "./color-picker";
import { FieldInputs, sentFieldValues } from "./field-inputs";
import { InventoryFormError, useInputMessages } from "./form-status";
import { PhotoField, withPhoto, type PhotoChoice } from "./photo-field";

const initialState: FormState = { error: null };

/** A variant as its edit form starts from it. */
export type EditableVariant = Pick<
  Variant,
  "id" | "name" | "color" | "photoId" | "fieldValues" | "notes"
>;

/** Edits a variant's name, colour, photo, field values and notes, in a dialog. */
export function VariantForm({
  variant,
  fields,
  suggestions,
  onSaved,
}: {
  variant: EditableVariant;
  fields: CategoryField[];
  suggestions: Record<string, string[]>;
  onSaved: () => void;
}) {
  const t = useTranslations("Inventory");
  // Here, not in its field: a refused form renders afresh.
  const [photo, setPhoto] = useState<PhotoChoice>();
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await withPhoto(updateVariantAction, photo)(previous, form);
      if (next.saved) onSaved();
      return next;
    },
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = useInputMessages(state);
  const ids = { name: useId(), notes: useId() };

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-4"
    >
      <input type="hidden" name="id" value={variant.id} />
      <div className="flex flex-col gap-space-2">
        <Label htmlFor={ids.name}>{t("variants.name")}</Label>
        <CheckedInput
          id={ids.name}
          name="name"
          defaultValue={sent.value("name") ?? variant.name}
          placeholder={t("variants.namePlaceholder")}
          error={errors.name}
        />
      </div>
      <ColorPicker
        defaultValue={sent.value("color") ?? variant.color}
        error={errors.color}
      />
      <PhotoField
        photoId={variant.photoId}
        choice={photo}
        onChoose={setPhoto}
        error={errors.photo}
      />
      <FieldInputs
        fields={fields}
        values={sentFieldValues(sent.values) ?? variant.fieldValues}
        suggestions={suggestions}
        errors={errors}
      />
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
