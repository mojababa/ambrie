"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  updatePatternDetailsAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { FormDialog } from "@/components/ui/form-dialog";

import { DetailsFields, type PatternDetails } from "./details-fields";
import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

type EditablePattern = PatternDetails & { id: string };

/** The pen beside a pattern's name: edits its name, difficulty and hours. */
export function PatternDetailsDialog({
  pattern,
}: {
  pattern: EditablePattern;
}) {
  const t = useTranslations("Patterns.pattern");
  return (
    <FormDialog
      trigger={
        <Button
          variant="text"
          size="icon"
          aria-label={t("editDetails")}
          title={t("editDetails")}
        />
      }
      label={<Pencil aria-hidden />}
      title={t("editDetails")}
    >
      {(close) => <DetailsForm pattern={pattern} onSaved={close} />}
    </FormDialog>
  );
}

function DetailsForm({
  pattern,
  onSaved,
}: {
  pattern: EditablePattern;
  onSaved: () => void;
}) {
  const t = useTranslations("Patterns.pattern");
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await updatePatternDetailsAction(previous, form);
      if (next.saved) onSaved();
      return next;
    },
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-5"
    >
      <input type="hidden" name="id" value={pattern.id} />
      <DetailsFields pattern={pattern} state={state} sent={sent} />
      <PatternFormError code={state.error} />
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("save")}
        </Button>
        <DialogClose render={<Button type="button" variant="outline" />}>
          {t("cancel")}
        </DialogClose>
      </DialogFooter>
    </form>
  );
}
