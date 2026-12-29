"use client";

import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  copyPatternAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/** Makes a copy of the pattern, which opens on its edit page. */
export function CopyButton({ patternId }: { patternId: string }) {
  const t = useTranslations("Patterns.copy");
  const [state, copy, pending] = useSaveAction(
    copyPatternAction,
    initialState,
    "copy-failed",
  );

  return (
    <form
      // Not `copy` itself, which the browser would send on its own before the
      // page is interactive: pressed twice then, it would make two copies.
      // This way React holds on to the presses, and drops those after the
      // first once that leads to the copy.
      action={(form) => copy(form)}
      className="flex flex-col gap-space-2"
    >
      <input type="hidden" name="id" value={patternId} />
      <Button
        type="submit"
        variant="text"
        disabled={pending}
        className="self-start"
      >
        <Copy aria-hidden />
        {pending ? t("making") : t("make")}
      </Button>
      <PatternFormError code={state.error} />
    </form>
  );
}
