"use client";

import { useTranslations } from "next-intl";

import {
  createPatternAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { LabeledInput } from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { cardStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/** Adds a pattern by its name, and goes on to its edit page for the rest. */
export function NewPatternForm() {
  const t = useTranslations("Patterns.pattern");
  const tError = useTranslations("Patterns.errors");
  const [state, action, pending] = useSaveAction(
    createPatternAction,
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
      className={cn(cardStyle, "flex flex-col gap-space-5 p-space-5")}
    >
      <LabeledInput
        label={t("name")}
        name="name"
        placeholder={t("namePlaceholder")}
        defaultValue={sent.value("name")}
        error={inputMessages(state.fieldErrors, tError).name}
        autoComplete="off"
        // Not `required`: a blank name gets our own message, not the browser's.
        aria-required
      />
      <PatternFormError code={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t("creating") : t("create")}
        </Button>
      </div>
    </form>
  );
}
