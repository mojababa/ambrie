import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export function PublicHeader() {
  const t = useTranslations("PublicHeader");
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-space-4 px-space-4 py-space-4 sm:px-space-6">
        <Link href="/">
          <Logo size="lg" />
        </Link>
        <Link href="/login" className={buttonVariants({ variant: "text" })}>
          {t("logIn")}
        </Link>
      </div>
    </header>
  );
}
