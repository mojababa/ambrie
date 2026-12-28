"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  archiveItemAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import type { Item } from "@/server/inventory/items";

import { InventoryFormError } from "./form-status";
import { ItemForm, type EditableItem } from "./item-form";

const initialState: FormState = { error: null };

/**
 * The pen beside a variant's name: edits its item's name, unit and skein
 * size, saying how many variants that affects, or archives the whole item.
 */
export function ItemDialog({
  item,
  variantCount,
  archivedVariantCount,
}: {
  item: EditableItem & Pick<Item, "archived">;
  /** All of its variants, archived ones too. */
  variantCount: number;
  archivedVariantCount: number;
}) {
  const t = useTranslations("Inventory.item");
  return (
    <FormDialog
      trigger={
        <Button
          variant="text"
          size="icon"
          aria-label={t("edit")}
          title={t("edit")}
        />
      }
      label={<Pencil aria-hidden />}
      title={t("edit")}
      description={
        <>
          {t("editIntro")}
          {variantCount > 1 && (
            <>
              {" "}
              {t("affects", {
                count: variantCount,
                archived: archivedVariantCount,
              })}
            </>
          )}
        </>
      }
    >
      {(close) => (
        <>
          <ItemForm item={item} onSaved={close} />
          {!item.archived && <ArchiveItem id={item.id} onArchived={close} />}
        </>
      )}
    </FormDialog>
  );
}

/** Archives the item with all its variants: below its edit form. */
function ArchiveItem({
  id,
  onArchived,
}: {
  id: string;
  onArchived: () => void;
}) {
  const t = useTranslations("Inventory.item");
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await archiveItemAction(previous, form);
      if (!next.error) onArchived();
      return next;
    },
    initialState,
    "save-failed",
  );
  return (
    <form
      action={action}
      className="flex flex-col gap-space-2 border-t pt-space-4"
    >
      <input type="hidden" name="id" value={id} />
      <p className="text-small text-ink-muted">{t("archiveWholeHint")}</p>
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          {t("archiveWhole")}
        </Button>
      </div>
      <InventoryFormError code={state.error} />
    </form>
  );
}
