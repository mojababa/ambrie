import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * The design system's loader: the mark with its button bobbing, the only
 * thing that loops. For a slow section's Suspense fallback: it appears
 * only once loading has taken `loader-delay`, so a quick load shows
 * nothing. With reduced motion, the button pulses rather than bobs.
 */
function Loader({ className, ...props }: React.ComponentProps<"div">) {
  const t = useTranslations("Loader");
  return (
    <div
      data-slot="loader"
      className={cn("flex justify-center py-space-10", className)}
      {...props}
    >
      <svg
        viewBox="0 0 48 60"
        role="img"
        aria-label={t("label")}
        className="h-10 w-8 animate-loader-in fill-pink"
      >
        <path d="M0 60V24A24 24 0 0 1 48 24V60H34V26A10 10 0 0 0 14 26V60Z" />
        <circle
          cx="24"
          cy="47"
          r="5"
          className="animate-loader-bob fill-lemon [transform-box:fill-box] motion-reduce:animate-loader-pulse"
        />
      </svg>
    </div>
  );
}

export { Loader };
