"use client";

import { useTranslations } from "next-intl";

import type { ProjectError } from "@/app/[locale]/(app)/projects/errors";
import { Notice } from "@/components/ui/notice";
import { fileLimits } from "@/lib/files";

/** Why a project form was refused, if it was. */
export function ProjectFormError({ code }: { code: ProjectError | null }) {
  const t = useTranslations("Projects.errors");
  if (!code) return null;
  return <Notice tone="error">{t(code, fileLimits)}</Notice>;
}
