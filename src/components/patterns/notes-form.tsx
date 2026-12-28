"use client";

import { useTranslations } from "next-intl";

import {
  updatePatternOverviewAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToastAfter } from "@/components/ui/toast";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/** A pattern's notes (its `overview`), saved where they are. */
export function NotesForm({
  patternId,
  overview,
}: {
  patternId: string;
  overview: string;
}) {
  const t = useTranslations("Patterns.pattern");
  const [state, action, pending] = useSaveAction(
    updatePatternOverviewAction,
    initialState,
    "save-failed",
  );
  useToastAfter(state);
  const sent = useSentValues(state);

  return (
    <form key={sent.key} action={action} className="flex flex-col gap-space-3">
      <input type="hidden" name="id" value={patternId} />
      <Textarea
        name="overview"
        aria-label={t("overview")}
        rows={6}
        defaultValue={sent.value("overview") ?? overview}
        placeholder={t("overviewHint")}
        // Once saved, it shows what was sent: nothing typed since is lost.
        readOnly={pending}
        className="min-h-32"
      />
      <PatternFormError code={state.error} />
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t("saving") : t("saveNotes")}
        </Button>
      </div>
    </form>
  );
}
