import Link from "next/link";
import { useTranslations } from "next-intl";

import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { buttonVariants } from "@/components/ui/button";

export function PublicFooter() {
  const t = useTranslations("PublicFooter");
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-space-3 px-space-4 py-space-6 text-small text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-space-6">
        <nav
          aria-label={t("label")}
          className="-ml-space-1 flex flex-wrap gap-x-space-4"
        >
          <Link href="/privacy" className={buttonVariants({ variant: "text" })}>
            {t("privacy")}
          </Link>
          <Link href="/terms" className={buttonVariants({ variant: "text" })}>
            {t("terms")}
          </Link>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-x-space-6 gap-y-space-3">
          <div className="flex flex-wrap gap-space-3">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
          <p>{t("copyright")}</p>
        </div>
      </div>
    </footer>
  );
}
