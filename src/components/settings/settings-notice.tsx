"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { GoogleErrorNotice } from "@/components/auth/google-sign-in";
import { Notice } from "@/components/ui/notice";

/** What Better Auth reports when the link to a new email address fails. */
const emailLinkErrors = [
  "INVALID_TOKEN",
  "TOKEN_EXPIRED",
  "USER_NOT_FOUND",
  "INVALID_USER",
];

/**
 * What brought the user back to settings: the link to their new email
 * address (`?email=changed`, with `error=` when it failed), or linking
 * Google (`?error=` when it failed). Reads the URL, so it must sit inside
 * `<Suspense>`.
 */
export function SettingsNotice() {
  const t = useTranslations("AppPages.settings.email");
  const params = useSearchParams();
  const error = params.get("error");
  if (error && emailLinkErrors.includes(error)) {
    return <Notice tone="error">{t("linkFailed")}</Notice>;
  }
  if (error) return <GoogleErrorNotice />;
  if (params.get("email") === "changed") {
    return <Notice tone="calm">{t("changed")}</Notice>;
  }
  return null;
}
