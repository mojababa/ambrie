"use client";

import { useTranslations } from "next-intl";

import type { InventoryError } from "@/app/[locale]/(app)/inventory/errors";
import { Notice } from "@/components/ui/notice";

/** Why an inventory form was refused, if it was. */
export function InventoryFormError({ code }: { code: InventoryError | null }) {
  const t = useTranslations("Inventory.errors");
  if (!code) return null;
  return <Notice tone="error">{t(code)}</Notice>;
}

/** "Tucked away." after an edit form went through. */
export function SavedNotice({ saved }: { saved?: boolean }) {
  const t = useTranslations("Inventory.item");
  if (!saved) return null;
  return <Notice tone="calm">{t("saved")}</Notice>;
}
