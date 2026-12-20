"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { FormError, useAuthSubmit } from "@/components/auth/form-parts";
import { LabeledInput } from "@/components/forms/inputs";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

import { SettingsNoticeText, SettingsSection } from "./settings-form-parts";

/**
 * Where the link in the email to the new address leads, once opened (see
 * `SettingsNotice`). Better Auth adds `error=` when the link has failed.
 */
const afterVerifying = "/settings?email=changed";

/**
 * The address the user logs in with, and changing it: the change takes
 * effect once they open the link emailed to the new address.
 */
export function EmailSection({ email }: { email: string }) {
  const t = useTranslations("AppPages.settings.email");
  const { error, pending, submit } = useAuthSubmit({ staysPending: false });
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [same, setSame] = useState(false);

  function changeEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem(
      "newEmail",
    ) as HTMLInputElement;
    const newEmail = input.value.trim();
    const unchanged = newEmail.toLowerCase() === email.toLowerCase();
    setSentTo(null);
    setSame(unchanged);
    if (unchanged) {
      input.focus();
      return;
    }
    void submit(
      () => authClient.changeEmail({ newEmail, callbackURL: afterVerifying }),
      () => setSentTo(newEmail),
    );
  }

  return (
    <SettingsSection title={t("title")}>
      <p className="text-sm">{t("current", { email })}</p>
      <form onSubmit={changeEmail} className="flex flex-col gap-3">
        <LabeledInput
          label={t("newEmail")}
          name="newEmail"
          type="email"
          autoComplete="email"
          error={same ? t("same") : undefined}
          required
        />
        <FormError code={error} />
        {sentTo && (
          <SettingsNoticeText>
            {t("sent", { email: sentTo })}
          </SettingsNoticeText>
        )}
        <Button
          type="submit"
          variant="outline"
          className="self-start"
          disabled={pending}
        >
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>
    </SettingsSection>
  );
}
