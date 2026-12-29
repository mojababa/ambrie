"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** Opens the browser's print window, which can also save a PDF. */
export function PrintButton() {
  const t = useTranslations("Patterns.pattern");
  return (
    <Button type="button" variant="text" onClick={() => window.print()}>
      <Printer aria-hidden />
      {t("print")}
    </Button>
  );
}
