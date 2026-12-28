import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";

/** The pattern list's title and actions, with the switch between its views. */
export function PatternsHeader({
  children,
}: {
  /** The switch, once there's something to say how many patterns it has. */
  children?: ReactNode;
}) {
  const t = useTranslations();
  return (
    <header className="flex flex-wrap items-center justify-between gap-space-3">
      <h1 className="text-title-lg">{t("AppPages.patterns.title")}</h1>
      <div className="flex flex-wrap items-center gap-space-3">
        {children}
        <Link href="/patterns/new" className={buttonVariants()}>
          {t("Patterns.newPattern")}
        </Link>
      </div>
    </header>
  );
}
