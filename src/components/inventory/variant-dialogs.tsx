"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import type { CategoryField } from "@/server/inventory/categories";

import { VariantForm, type EditableVariant } from "./variant-form";

/** What a variant's field inputs are made of. */
export type CategoryInputs = {
  /** Its category's. */
  fields: CategoryField[];
  /** Values already in use, by field id. */
  suggestions: Record<string, string[]>;
};

/** Edits a variant's name, colour, photo, field values and notes. */
export function EditVariantDialog({
  variant,
  ...inputs
}: CategoryInputs & { variant: EditableVariant }) {
  const t = useTranslations("Inventory.variants");
  return (
    <FormDialog
      trigger={<Button variant="text" />}
      label={t("edit")}
      title={t("editTitle")}
    >
      {(close) => <VariantForm {...inputs} variant={variant} onSaved={close} />}
    </FormDialog>
  );
}
