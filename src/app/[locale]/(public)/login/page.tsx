import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm, PasswordResetNotice } from "@/components/auth/login-form";
import { GoogleSignInOption } from "@/components/auth/google-sign-in";
import { buttonVariants } from "@/components/ui/button";
import { linkStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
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
      <div className="flex flex-col text-small text-ink-muted">
        <Link
          href="/forgot-password"
          className={cn(
            buttonVariants({ variant: "text" }),
            "-ml-space-1 self-start",
          )}
        >
          {t("forgotPassword")}
        </Link>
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
