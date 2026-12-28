"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import {
  updatePatternTextsAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { useDroppedOnLeave } from "@/components/forms/leave-guard";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToastAfter } from "@/components/ui/toast";
import type { PatternText } from "@/lib/patterns";
import { cn } from "@/lib/utils";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

type PatternTextFormProps = {
  patternId: string;
  name: PatternText;
  text: string;
  label: string;
  labelShown?: boolean;
  placeholder: string;
  /** What its button says. */
  save: string;
};

/**
 * One of a pattern's free texts, saved alone and where it is. Its `label`
 * is only shown when `labelShown`: a panel's title says the same.
 */
export function PatternTextForm(props: PatternTextFormProps) {
  return <TextForm key={useDroppedOnLeave()} {...props} />;
}

function TextForm({
  patternId,
  name,
  text,
  label,
  labelShown = false,
  placeholder,
  save,
}: PatternTextFormProps) {
  const t = useTranslations("Patterns.pattern");
  const inputId = useId();
  const [state, action, pending] = useSaveAction(
    updatePatternTextsAction,
    initialState,
    "save-failed",
  );
  useToastAfter(state);
  const sent = useSentValues(state);

  return (
    <form key={sent.key} action={action} className="flex flex-col gap-space-3">
      <input type="hidden" name="id" value={patternId} />
      <Label htmlFor={inputId} className={cn(!labelShown && "sr-only")}>
        {label}
      </Label>
      <Textarea
        id={inputId}
        name={name}
        rows={6}
        defaultValue={sent.value(name) ?? text}
        placeholder={placeholder}
        // Once saved, it shows what was sent: nothing typed since is lost.
        readOnly={pending}
        className="min-h-32"
      />
      <PatternFormError code={state.error} />
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t("saving") : save}
        </Button>
      </div>
    </form>
  );
}
