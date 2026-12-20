"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import type { SettingsError } from "@/app/[locale]/(app)/settings/errors";
import { Notice } from "@/components/ui/notice";
import { fileLimits } from "@/lib/files";

/** Why a settings form was refused, if it was. */
export function SettingsFormError({ code }: { code: SettingsError | null }) {
  const t = useTranslations("AppPages.settings.errors");
  if (!code) return null;
  return <Notice tone="error">{t(code, fileLimits)}</Notice>;
}

/** A short confirmation once a settings form went through. */
export function SettingsNoticeText({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Notice tone="calm">{children}</Notice>;
}

/** A settings section: a heading and what it holds. */
export function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="text-lg font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}
