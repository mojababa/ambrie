import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export function PublicHeader() {
  const t = useTranslations("PublicHeader");
  return (
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 py-4">
      <Link href="/">
        <Logo />
      </Link>
      <Link href="/login" className={buttonVariants({ variant: "text" })}>
        {t("logIn")}
      </Link>
    </header>
  );
}
