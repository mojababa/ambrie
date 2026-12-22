"use client";

import { useTranslations } from "next-intl";

import { useSentValues } from "@/components/app/use-sent-values";
import { CurrencyField, FormError } from "@/components/auth/form-parts";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { isCurrency } from "@/lib/currencies";

import { setUpWorkspace, type SetUpWorkspaceState } from "./actions";

const initialState: SetUpWorkspaceState = { error: null };

export function WorkspaceSetupForm() {
  const t = useTranslations("WelcomePage");
  const [state, action, pending] = useSaveAction(
    setUpWorkspace,
    initialState,
    "UNKNOWN",
  );
  const sent = useSentValues(state);
  const currency = sent.value("currency");

  return (
    <form key={sent.key} action={action} className="flex flex-col gap-5">
      <CurrencyField
        defaultValue={currency && isCurrency(currency) ? currency : undefined}
      />
      <FormError code={state.error} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
