"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { authClient } from "@/lib/auth-client";

import { Field, FormError, useAuthSubmit } from "./form-parts";

/**
 * The emailed reset link goes through /api/auth/reset-password/:token, which
 * sends the user here with `?token=…`, or `?error=INVALID_TOKEN` when the link
 * is invalid or expired.
 */
export function ResetPasswordForm() {
  const t = useTranslations("ResetPasswordPage");
  const tAuth = useTranslations("Auth");
  const router = useRouter();
  const token = useSearchParams().get("token");
  const { error, pending, submit } = useAuthSubmit();

  if (!token || error === "INVALID_TOKEN") {
    return (
      <div className="flex flex-col gap-5">
        <Notice tone="error">{t("invalidLink")}</Notice>
        <Link href="/forgot-password" className={buttonVariants()}>
          {t("requestNew")}
        </Link>
      </div>
    );
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    return submit(
      () =>
        authClient.resetPassword({
          newPassword: String(form.get("password")),
          token: token!,
        }),
      () => router.replace("/login?reset=done"),
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <Field
        label={tAuth("newPassword")}
        hint={tAuth("passwordHint")}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <FormError code={error} />
      <Button type="submit" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
