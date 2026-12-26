"use client";

import { useId, useState } from "react";
import { flushSync } from "react-dom";

/** A filter in a pill, filled in while it's pressed. */
const chipStyle =
  "min-h-control cursor-pointer rounded-pill border border-border-strong bg-surface-card px-space-4 text-body font-medium text-ink transition-[color,background-color,border-color,scale] duration-motion-fast ease-settle hover:bg-surface-track aria-pressed:border-lavender aria-pressed:bg-lavender aria-pressed:text-on-accent motion-safe:active:scale-press-scale";

/**
 * A single-choice filter of the form around it, submitted as `name`.
 * Choosing a chip sends the form at once, with whatever else is in it.
 */
function FilterChips({
  label,
  name,
  value,
  allLabel,
  options,
}: {
  label: string;
  name: string;
  /** The choice the list is filtered by now, or "" when by none. */
  value: string;
  /** The first chip, for no filter. */
  allLabel: string;
  options: { value: string; label: string }[];
}) {
  const labelId = useId();
  // The chip just pressed shows at once, before the list is filtered by it.
  // Whenever the filter changes, by it or otherwise, the filter wins.
  const [choice, setChoice] = useState({ value, filter: value });
  if (choice.filter !== value) setChoice({ value, filter: value });

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex flex-col gap-space-2"
    >
      <span id={labelId} className="text-small leading-none font-semibold">
        {label}
      </span>
      <input type="hidden" name={name} value={choice.value} />
      <div className="flex flex-wrap gap-space-2">
        {/* The list may be filtered by a choice no longer offered: no chip is
            pressed then, "All" least of all. */}
        {[{ value: "", label: allLabel }, ...options].map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === choice.value}
            onClick={(event) => {
              // The form reads the choice from the page.
              flushSync(() =>
                setChoice({ value: option.value, filter: value }),
              );
              event.currentTarget.form?.requestSubmit();
            }}
            className={chipStyle}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export { chipStyle, FilterChips };
