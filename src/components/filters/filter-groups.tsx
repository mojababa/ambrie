"use client";

import { useFormatter } from "next-intl";
import type { ReactNode } from "react";

import { chipStyle } from "@/components/ui/filter-chips";

/** A filter that's on, shown as a chip that takes it off. */
export type ActiveFilter<Search> = {
  key: string;
  label: string;
  /** What taking it off changes. */
  without: Partial<Search>;
};

/**
 * One labelled group of the Filter panel. `oneChoice` and `severalChoices`
 * make the usual ones; a page can make its own for anything else, such as
 * a pair of dates.
 */
export type FilterGroup<Search> = {
  key: string;
  label: string;
  /** Those of its filters that are on. */
  active: ActiveFilter<Search>[];
  /** What it's set with, applying each change at once. */
  controls: (change: (changes: Partial<Search>) => void) => ReactNode;
};

/** A group of chips to choose one of, or all. */
export function oneChoice<Search>({
  key,
  label,
  allLabel,
  chosen,
  values,
  labelOf,
  choose,
}: {
  key: string;
  label: string;
  /** The first chip, for no filter. */
  allLabel: string;
  /** The value filtered by, or "" when by none. It may not be on offer. */
  chosen: string;
  /** The values on offer. */
  values: string[];
  labelOf: (value: string) => string;
  /** What choosing `value`, or "" for all, changes. */
  choose: (value: string) => Partial<Search>;
}): FilterGroup<Search> {
  return {
    key,
    label,
    active: chosen
      ? [{ key, label: labelOf(chosen), without: choose("") }]
      : [],
    controls: (change) => (
      <div className="flex flex-row flex-wrap gap-space-2">
        {["", ...values].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === chosen}
            onClick={() => {
              if (value !== chosen) change(choose(value));
            }}
            className={chipStyle}
          >
            {value ? labelOf(value) : allLabel}
          </button>
        ))}
      </div>
    ),
  };
}

/**
 * A group of values to tick any number of, each with how many have it.
 * A ticked value that isn't on offer is there too, to be unticked.
 */
export function severalChoices<Search, Value extends string = string>({
  key,
  label,
  chosen,
  values,
  labelOf,
  activeLabelOf,
  countLabel,
  choose,
}: {
  key: string;
  label: string;
  /** The values ticked. */
  chosen: Value[];
  /** The values on offer. */
  values: { value: Value; count: number }[];
  labelOf: (value: Value) => string;
  /** The chip of a ticked value, which stands apart from the group. */
  activeLabelOf: (value: Value) => string;
  /** A count in words, for assistive technology. */
  countLabel: (count: number) => string;
  /** What ticking just `values` changes. */
  choose: (values: Value[]) => Partial<Search>;
}): FilterGroup<Search> {
  const offered = [...values];
  for (const value of chosen) {
    if (!offered.some((other) => other.value === value)) {
      offered.push({ value, count: 0 });
    }
  }
  const others = (value: Value) => chosen.filter((other) => other !== value);
  return {
    key,
    label,
    active: chosen.map((value) => ({
      key: `${key} ${value}`,
      label: activeLabelOf(value),
      without: choose(others(value)),
    })),
    controls: (change) => (
      <div className="flex flex-col">
        {offered.map(({ value, count }) => (
          <FilterCheckbox
            key={value}
            checked={chosen.includes(value)}
            onChange={(wanted) =>
              change(choose(wanted ? [...others(value), value] : others(value)))
            }
          >
            <span className="min-w-0 flex-1 break-words">{labelOf(value)}</span>
            <Count count={count} label={countLabel(count)} />
          </FilterCheckbox>
        ))}
      </div>
    ),
  };
}

function Count({ count, label }: { count: number; label: string }) {
  const format = useFormatter();
  return (
    <>
      <span aria-hidden className="text-ink-muted tabular-nums">
        {format.number(count)}
      </span>
      <span className="sr-only">{label}</span>
    </>
  );
}

export function FilterCheckbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-control cursor-pointer items-center gap-space-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}
