import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { cardStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** One section of a variant's page or of the form for adding, as a card, with its `action` beside its title. */
export function Panel({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        cardStyle,
        "flex min-w-0 flex-col gap-space-3 p-space-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-space-3">
        <h2 className="text-title-sm">{title}</h2>
        {/* 44px to tap, without making the title's line taller. */}
        {action && <div className="-my-3">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** A row of a panel's list, as the link or button around a `PanelRow`. */
export const panelRowStyle =
  "group flex min-h-control w-full cursor-pointer items-center gap-space-3 py-space-2 text-left";

/** What a row of a panel's list leads to: its name, over its details if any. */
export function PanelRow({
  name,
  details,
}: {
  name: string;
  details?: ReactNode;
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium break-words underline-offset-4 group-hover:underline">
          {name}
        </span>
        {details && (
          <span className="text-small break-words text-ink-muted">
            {details}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
    </>
  );
}
