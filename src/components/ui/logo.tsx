import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

// The design system's Logo: the niche mark (its "ambrie-mark.svg") reads as the
// "a", followed by "mbrie" in live Outfit type, baselines aligned. The mark's
// size and the word's spacing are the guideline's own values (its bundle.css);
// the large size has no token of its own.
const sizes = {
  /** Sidebar and headers. */
  md: {
    mark: "h-[30px] w-6",
    word: "ml-[calc(0.04em-0.5px)] text-wordmark",
  },
  /** Three times as big, for public pages; twice on phones, where it fits. */
  lg: {
    mark: "h-[60px] w-12 sm:h-[90px] sm:w-[72px]",
    word: "ml-[calc(0.04em-1px)] text-[62px] leading-[0.82] font-semibold tracking-[-1px] sm:ml-[calc(0.04em-1.5px)] sm:text-[93px] sm:tracking-[-1.5px]",
  },
};

/**
 * The Ambrie lockup, announced by the app's name rather than "mbrie". Put it
 * in a link to make it one; the link takes its name.
 */
function Logo({
  size = "md",
  className,
  ...props
}: React.ComponentProps<"span"> & { size?: keyof typeof sizes }) {
  const t = useTranslations("Metadata");
  return (
    <span
      data-slot="logo"
      role="img"
      aria-label={t("title")}
      // The mark has no baseline of its own, so its bottom edge sits on the
      // word's baseline. Margin, not gap, spaces the word.
      className={cn("inline-flex items-baseline", className)}
      {...props}
    >
      <svg
        viewBox="0 0 48 60"
        aria-hidden="true"
        className={cn("block shrink-0 fill-pink", sizes[size].mark)}
      >
        <path d="M0 60V24A24 24 0 0 1 48 24V60H34V26A10 10 0 0 0 14 26V60Z" />
        <circle cx="24" cy="47" r="5" />
      </svg>
      <span className={cn("font-display text-ink", sizes[size].word)}>
        mbrie
      </span>
    </span>
  );
}

export { Logo };
