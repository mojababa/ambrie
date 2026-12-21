"use client";

import { useTranslations } from "next-intl";

import type { FinancesError } from "@/app/[locale]/(app)/finances/errors";
import { Notice } from "@/components/ui/notice";

/** Why a finances form was refused, if it was. */
export function FinancesFormError({ code }: { code: FinancesError | null }) {
  const t = useTranslations("Finances.errors");
  if (!code) return null;
  return <Notice tone="error">{t(code)}</Notice>;
}
