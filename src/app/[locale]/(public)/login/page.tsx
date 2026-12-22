import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm, PasswordResetNotice } from "@/components/auth/login-form";
import { GoogleSignInOption } from "@/components/auth/google-sign-in";
import { linkStyle } from "@/components/ui/styles";
import { isGoogleSignInEnabled } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("LoginPage");
  return { title: t("title") };
}

export default function LoginPage() {
  const t = useTranslations("LoginPage");
  return (
    <AuthCard title={t("title")}>
      <Suspense>
        <PasswordResetNotice />
      </Suspense>
      {isGoogleSignInEnabled() && <GoogleSignInOption returnTo="/login" />}
      <LoginForm />
      <div className="flex flex-col gap-space-2 text-small text-ink-muted">
        <p>
          <Link href="/forgot-password" className={linkStyle}>
            {t("forgotPassword")}
          </Link>
        </p>
        <p>
          {t("noAccount")}{" "}
          <Link href="/signup" className={linkStyle}>
            {t("signUp")}
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
