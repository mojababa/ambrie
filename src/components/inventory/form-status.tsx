"use client";

import { useTranslations } from "next-intl";

import type { InventoryError } from "@/app/[locale]/(app)/inventory/errors";
import { inputMessages } from "@/components/forms/refused-inputs";
import { Notice } from "@/components/ui/notice";
import { fileLimits } from "@/lib/files";
import type { FieldErrors } from "@/server/result";

/** The message of each input an inventory form was refused for, by name. */
export function useInputMessages({
  fieldErrors,
}: {
  fieldErrors?: FieldErrors<InventoryError>;
}) {
  const t = useTranslations("Inventory.errors");
  return inputMessages(fieldErrors, (error) => t(error, fileLimits));
}

/** Why an inventory form was refused, if it was. */
export function InventoryFormError({ code }: { code: InventoryError | null }) {
  const t = useTranslations("Inventory.errors");
  if (!code) return null;
  return <Notice tone="error">{t(code, fileLimits)}</Notice>;
}

/** "Saved." after an edit form went through. */
export function SavedNotice({ saved }: { saved?: boolean }) {
  const t = useTranslations("Inventory.item");
  if (!saved) return null;
  return <Notice tone="calm">{t("saved")}</Notice>;
}
