import Image from "next/image";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import materials from "./illustrations/empty-materials.svg";
import patterns from "./illustrations/empty-patterns.svg";
import projects from "./illustrations/empty-projects.svg";
import search from "./illustrations/empty-search.svg";
import { dashedStyle } from "./styles";

// The design system's empty-state illustrations (its Illustrations group),
// copied as they are. Each kind has its title and hint under EmptyState in
// the messages.
const illustrations = { materials, patterns, projects, search };

// The illustration's size and the inline padding are the design system's own
// values (its bundle.css); neither has a token.

/**
 * A section's list with nothing in it yet, or a search that found nothing:
 * the illustration of its `kind`, one calm line and a hint of what to do.
 * The page's primary button already offers the action, so it has none of
 * its own, but for a way out to what there is, as `children`. The illustration
 * is decoration; the words carry the meaning.
 */
function EmptyState({
  kind,
  title,
  hint,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  kind: keyof typeof illustrations;
  /** In place of the title of its kind. */
  title?: string;
  /** In place of the hint of its kind. */
  hint?: string;
}) {
  const t = useTranslations("EmptyState");
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "rounded-card-lg px-space-6 py-space-8 text-center",
        dashedStyle,
        className,
      )}
      {...props}
    >
      <Image
        src={illustrations[kind]}
        alt=""
        className="mx-auto mb-space-3 block h-[137px] w-[180px]"
      />
      <p className="font-display text-title-md text-ink">
        {title ?? t(`${kind}.title`)}
      </p>
      <p className="mt-1.5 text-ink-muted">{hint ?? t(`${kind}.hint`)}</p>
      {children && <div className="mt-space-3">{children}</div>}
    </div>
  );
}

/**
 * The text-only empty state, in a line or two: for Offers, Finances and
 * side panels.
 */
function EmptyStateInline({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-state"
      className={cn(
        "rounded-card-sm px-[18px] py-space-4 text-ink-secondary",
        dashedStyle,
        className,
      )}
      {...props}
    />
  );
}

export { EmptyState, EmptyStateInline };
