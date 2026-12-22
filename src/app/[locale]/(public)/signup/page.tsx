import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";
import { GoogleSignInOption } from "@/components/auth/google-sign-in";
import { linkStyle } from "@/components/ui/styles";
import { isGoogleSignInEnabled } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignupPage");
  return { title: t("title") };
}

export default function SignupPage() {
  const t = useTranslations("SignupPage");
  return (
    <AuthCard title={t("title")} intro={t("intro")}>
      {isGoogleSignInEnabled() && <GoogleSignInOption returnTo="/signup" />}
      <SignupForm />
      <p className="text-small text-ink-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className={linkStyle}>
          {t("logIn")}
        </Link>
      </p>
    </AuthCard>
  );
}
