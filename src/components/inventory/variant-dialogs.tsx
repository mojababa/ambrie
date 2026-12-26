"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { dashedStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import type { CategoryField } from "@/server/inventory/categories";

import { FormDialog } from "./form-dialog";
import { VariantForm, type EditableVariant } from "./variant-form";
import { dotStyle } from "./variant-dots";

/** What a variant's field inputs are made of. */
export type CategoryInputs = {
  /** Its category's. */
  fields: CategoryField[];
  /** Values already in use, by field id. */
  suggestions: Record<string, string[]>;
};

/** Edits a variant's name, colour, field values and notes. */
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
      {(close) => (
        <VariantForm {...inputs} target={{ variant }} onSaved={close} />
      )}
    </FormDialog>
  );
}

/** The end of an item's row of colour dots: adds a variant to it. */
export function AddVariantDialog({
  itemId,
  defaultFieldValues,
  ...inputs
}: CategoryInputs & {
  itemId: string;
  /** What its field values start from: those of the variant looked at. */
  defaultFieldValues: Record<string, string>;
}) {
  const t = useTranslations("Inventory.variants");
  return (
    <FormDialog
      trigger={
        <button type="button" className={cn(dotStyle, "cursor-pointer")} />
      }
      label={
        <>
          <span
            className={cn(
              dashedStyle,
              "flex size-9 items-center justify-center rounded-pill",
            )}
          >
            <Plus aria-hidden className="size-4.5" />
          </span>
          {t("add")}
        </>
      }
      title={t("add")}
      description={t("intro")}
    >
      {(close) => (
        <VariantForm
          {...inputs}
          target={{ itemId, defaultFieldValues }}
          onSaved={close}
        />
      )}
    </FormDialog>
  );
}
