import type { ReactNode } from "react";

import { cardStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** One section of a variant's page, as a card, with its `action` beside its title. */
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
