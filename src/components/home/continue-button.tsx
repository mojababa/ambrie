import { Bookmark } from "lucide-react";
import { useTranslations } from "next-intl";

import { ContinueTo } from "@/components/projects/continue-to";
import { buttonVariants } from "@/components/ui/button";
import type { ContinuePoint } from "@/server/projects/progress";

/** Continue, from any project's bookmarks. Nothing without any. */
export function ContinueButton({ bookmarks }: { bookmarks: ContinuePoint[] }) {
  const t = useTranslations("Home");
  return (
    <ContinueTo
      bookmarks={bookmarks}
      className={buttonVariants({ size: "lg", className: "self-start" })}
    >
      <Bookmark aria-hidden className="fill-current" />
      {t("continue")}
    </ContinueTo>
  );
}
