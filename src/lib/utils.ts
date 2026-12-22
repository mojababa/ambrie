import { createCn } from "cn/config";

/**
 * Joins class names; of two that set the same thing, the last wins. It has
 * to be told the names globals.css adds to Tailwind's scales, or it keeps
 * both, or takes a text size (`text-body`) for a text colour.
 */
export const cn = createCn({
  extend: {
    theme: {
      text: [
        "display",
        "title-xl",
        "title-lg",
        "stat",
        "title-md",
        "title-sm",
        "wordmark",
        "body-lg",
        "body",
        "label",
        "small",
        "caption",
        "eyebrow",
      ],
      radius: ["card-sm", "card", "card-lg", "panel", "arch", "pill"],
      shadow: ["toast", "shelf", "niche"],
      ease: ["settle", "exit"],
      animate: ["confetti", "loader-in", "loader-bob", "loader-pulse"],
      spacing: [
        "space-1",
        "space-2",
        "space-3",
        "space-4",
        "space-5",
        "space-6",
        "space-7",
        "space-8",
        "space-10",
        "space-14",
        "control",
        "control-lg",
        "sidebar",
        "content-max",
      ],
    },
    classGroups: {
      duration: [{ duration: ["motion-fast", "motion-base", "motion-slow"] }],
      delay: [{ delay: ["loader-delay"] }],
      scale: [{ scale: ["press-scale"] }],
    },
  },
});
