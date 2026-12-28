"use client";

import { useTranslations } from "next-intl";

import {
  patternLifecycleAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { beforeLeaving } from "@/components/forms/leave-guard";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/**
 * Archive or restore, and delete, for a pattern. Deleting asks first; when
 * a project or offer uses the pattern, the refusal says to archive it.
 */
export function PatternLifecycleButtons({
  id,
  archived,
}: {
  id: string;
  archived: boolean;
}) {
  const t = useTranslations("Patterns.lifecycle");
  const [state, formAction, pending] = useSaveAction(
    patternLifecycleAction,
    initialState,
    "save-failed",
  );

  return (
    <form action={formAction} className="flex flex-col gap-space-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-space-3">
        <Button
          type="submit"
          name="intent"
          value={archived ? "restore" : "archive"}
          variant="outline"
          disabled={pending}
          onClick={(event) => {
            // It leads to the pattern's page.
            event.preventDefault();
            const button = event.currentTarget;
            beforeLeaving(() => button.form?.requestSubmit(button));
          }}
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
            // Asked once: what isn't saved goes with the pattern.
            if (!window.confirm(t("confirmDelete"))) event.preventDefault();
          }}
        >
          {t("delete")}
        </Button>
      </div>
      <PatternFormError code={state.error} />
    </form>
  );
}
