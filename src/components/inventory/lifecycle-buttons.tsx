"use client";

import { useTranslations } from "next-intl";

import type { FormState } from "@/app/[locale]/(app)/inventory/actions";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { MarkRemoving } from "@/components/ui/list-motion";

import { InventoryFormError } from "./form-status";

const initialState: FormState = { error: null };

/**
 * Archive or restore, and delete, for a category, item or variant. Deleting
 * asks first; when history uses the record, the refusal says to archive it.
 */
export function LifecycleButtons({
  id,
  archived,
  action,
  confirmDelete,
}: {
  id: string;
  archived: boolean;
  /** One of the `…LifecycleAction`s, taking `id` and `intent`. */
  action: (state: FormState, form: FormData) => Promise<FormState>;
  confirmDelete: string;
}) {
  const t = useTranslations("Inventory.lifecycle");
  const [state, formAction, pending] = useSaveAction(
    action,
    initialState,
    "save-failed",
  );

  return (
    <form action={formAction} className="flex flex-col gap-space-2">
      <input type="hidden" name="id" value={id} />
      {/* In a ListMotion list, what is deleted fades where it was. */}
      <MarkRemoving intent="delete" />
      <div className="flex flex-wrap gap-space-3">
        <Button
          type="submit"
          name="intent"
          value={archived ? "restore" : "archive"}
          variant="outline"
          disabled={pending}
        >
          {archived ? t("restore") : t("archive")}
        </Button>
        <Button
          type="submit"
          name="intent"
          value="delete"
          variant="destructive"
          disabled={pending}
          onClick={(event) => {
            if (!window.confirm(confirmDelete)) event.preventDefault();
          }}
        >
          {t("delete")}
        </Button>
      </div>
      <InventoryFormError code={state.error} />
    </form>
  );
}
