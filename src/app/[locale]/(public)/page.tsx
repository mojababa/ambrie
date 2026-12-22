import Link from "next/link";
import { useTranslations } from "next-intl";

import { PatternMain } from "@/components/public/pattern-main";
import { buttonVariants } from "@/components/ui/button";

const features = ["inventory", "patterns", "projects", "finances"] as const;

export default function LandingPage() {
  const t = useTranslations("LandingPage");
  return (
    <PatternMain className="max-w-3xl gap-space-10">
      <section className="flex flex-col items-center gap-space-4 text-center">
        <h1 className="text-title-xl">{t("title")}</h1>
        <p className="text-body-lg">{t("tagline")}</p>
        <p className="max-w-xl text-ink-muted">{t("description")}</p>
        <div className="flex flex-wrap justify-center gap-space-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            {t("signUp")}
          </Link>
          <Link
            href="/login"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            {t("logIn")}
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-space-5">
        <h2 className="text-center text-title-md">{t("featuresTitle")}</h2>
        <ul className="grid gap-space-4 sm:grid-cols-2">
          {features.map((feature) => (
            <li
              key={feature}
              className="rounded-card border bg-surface-inner p-space-5"
            >
              <h3 className="text-title-sm">
                {t(`features.${feature}.title`)}
              </h3>
              <p className="mt-space-1 text-small text-ink-muted">
                {t(`features.${feature}.body`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-space-2 text-center text-small text-ink-muted">
        <p>{t("nameStory")}</p>
        <p>{t("install")}</p>
      </div>
    </PatternMain>
  );
}
