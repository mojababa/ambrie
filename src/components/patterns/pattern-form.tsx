"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import {
  createPatternAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { DetailsFields } from "./details-fields";
import { LinksFields } from "./links-fields";
import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/** Adds a pattern, with its details, notes and links. */
export function PatternForm() {
  const t = useTranslations("Patterns.pattern");
  const [state, action, pending] = useSaveAction(
    createPatternAction,
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const notesId = useId();

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-6"
    >
      <DetailsFields state={state} sent={sent} />
      <div className="flex flex-col gap-space-2">
        <Label htmlFor={notesId}>{t("overview")}</Label>
        <Textarea
          id={notesId}
          name="overview"
          rows={8}
          defaultValue={sent.value("overview")}
          placeholder={t("overviewHint")}
          className="min-h-32"
        />
      </div>
      <LinksFields state={state} sent={sent} pending={pending} />
      <PatternFormError code={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t("creating") : t("create")}
        </Button>
      </div>
    </form>
  );
}
