"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic } from "react";

import {
  setPatternTestedAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSaveAction } from "@/components/forms/use-save-action";
import { chipStyle } from "@/components/ui/filter-chips";
import { cn } from "@/lib/utils";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/**
 * Marks a pattern Tested, or takes that off again. It saves at once, and
 * has a checkmark while it's on, which tells it from the open section's
 * button beside it.
 */
export function TestedButton({
  patternId,
  tested,
}: {
  patternId: string;
  tested: boolean;
}) {
  const t = useTranslations("Patterns");
  const [state, save] = useSaveAction(
    setPatternTestedAction,
    initialState,
    "save-failed",
  );
  // Shown at once; when saving fails, it's back to what it was.
  const [on, setOn] = useOptimistic(tested);

  return (
    <form
      action={(form) => {
        setOn(!on);
        save(form);
      }}
      className="flex flex-col gap-space-2"
    >
      <input type="hidden" name="id" value={patternId} />
      <input type="hidden" name="tested" value={on ? "" : "1"} />
      <button
        type="submit"
        aria-pressed={on}
        className={cn(
          chipStyle,
          "flex items-center gap-space-2 self-start aria-pressed:border-mint aria-pressed:bg-mint",
        )}
      >
        {on && <Check aria-hidden className="size-4 shrink-0" />}
        {t("tested")}
      </button>
      <PatternFormError code={state.error} />
    </form>
  );
}
