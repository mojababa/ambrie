import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { cardStyle } from "./styles";

/** What is known of something, as a card: each fact's name and its value. */
export function FactList({
  facts,
}: {
  facts: { term: string; value: ReactNode }[];
}) {
  return (
    <dl
      className={cn(
        cardStyle,
        "grid gap-x-space-6 gap-y-space-1 px-space-4 py-space-3 sm:grid-cols-[auto_1fr]",
      )}
    >
      {facts.map((fact) => (
        <div key={fact.term} className="contents">
          <dt className="text-small text-ink-muted">{fact.term}</dt>
          <dd className="mb-space-2 break-words sm:mb-0">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
