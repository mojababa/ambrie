"use client";

import { useTranslations } from "next-intl";

import {
  updatePatternLinksAction,
  type LinksFormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { useDroppedOnLeave } from "@/components/forms/leave-guard";
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { useToastAfter } from "@/components/ui/toast";
import type { PatternLink } from "@/server/patterns/patterns";

import { LinksFields } from "./links-fields";
import { PatternFormError } from "./pattern-form-error";

const initialState: LinksFormState = { error: null };

type LinksFormProps = { patternId: string; links: PatternLink[] };

/** A pattern's links, saved together as a list, where they are. */
export function LinksForm(props: LinksFormProps) {
  return <LinksListForm key={useDroppedOnLeave()} {...props} />;
}

function LinksListForm({ patternId, links }: LinksFormProps) {
  const t = useTranslations("Patterns.pattern");
  const [state, action, pending] = useSaveAction(
    updatePatternLinksAction,
    initialState,
    "save-failed",
  );
  useToastAfter(state);
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-3"
    >
      <input type="hidden" name="id" value={patternId} />
      <LinksFields
        // Afresh on the links as they were saved, but never because the page
        // was refreshed by something else saving: rows not saved yet stay.
        key={state.links?.map(({ id }) => id).join()}
        links={state.links ?? links}
        state={state}
        sent={sent}
        pending={pending}
      />
      <PatternFormError code={state.error} />
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? t("saving") : t("saveLinks")}
        </Button>
      </div>
    </form>
  );
}
