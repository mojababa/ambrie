import Image from "next/image";

import { cn } from "@/lib/utils";

import materials from "./illustrations/empty-materials.svg";
import patterns from "./illustrations/empty-patterns.svg";
import projects from "./illustrations/empty-projects.svg";
import search from "./illustrations/empty-search.svg";

// The design system's empty-state illustrations (its Illustrations group),
// copied as they are.
const illustrations = { materials, patterns, projects, search };

/** Both kinds: a dashed outline, room on the shelf for what's to come. */
const outline = "border-[1.5px] border-dashed border-border-strong";

/**
 * A section's list with nothing in it yet, or a search that found nothing:
 * the section's illustration, one calm line and a hint of what to do. The
 * page's primary button already offers the action, so it has none of its
 * own. The illustration is decoration; the words carry the meaning.
 */
function EmptyState({
  illustration,
  title,
  hint,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  illustration: keyof typeof illustrations;
  title: string;
  hint: string;
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "rounded-card-lg px-space-6 py-space-8 text-center",
        outline,
        className,
      )}
      {...props}
    >
      <Image
        src={illustrations[illustration]}
        alt=""
        className="mx-auto mb-space-3 block h-[137px] w-[180px]"
      />
      <p className="font-display text-title-md text-ink">{title}</p>
      <p className="mt-1.5 text-ink-muted">{hint}</p>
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
        outline,
        className,
      )}
      {...props}
    />
  );
}

export { EmptyState, EmptyStateInline };
