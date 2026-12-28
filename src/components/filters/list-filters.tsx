"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { chipStyle } from "@/components/ui/filter-chips";
import { FilterPanel } from "@/components/ui/filter-panel";
import { SearchField } from "@/components/ui/search-field";
import { cn } from "@/lib/utils";

import {
  FilterCheckbox,
  type ActiveFilter,
  type FilterGroup,
} from "./filter-groups";
import type { ListSearch } from "./use-list-search";

/** A filter that is either on or off, such as "Archived only". */
export type FilterSwitch<Search> = {
  key: string;
  label: string;
  on: boolean;
  /** What turning it on, or off, changes. */
  turn: (on: boolean) => Partial<Search>;
};

/**
 * A list's search, its Filter button with the panel it opens, and the
 * filters that are on, with a way out when nothing matches. What there is
 * to filter by is the page's to say; `useListSearch` keeps what's chosen.
 * The page shows the matches below, under a `ResultCount`.
 */
export function ListFilters<Search extends { q: string }>({
  search,
  groups,
  switches,
  shownCount,
  searchPlaceholder,
  doneLabel,
}: {
  search: ListSearch<Search>;
  groups: FilterGroup<Search>[];
  /** Under the groups. */
  switches: FilterSwitch<Search>[];
  /** How many things match. */
  shownCount: number;
  searchPlaceholder: string;
  /** The button closing the panel on a phone, saying what it leads to. */
  doneLabel: string;
}) {
  const t = useTranslations("ListFilters");
  const filterButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const { current, noFilters, hrefOf, text, type, searchTyped, change } =
    search;

  // What was typed before the page could follow it.
  const takeEarlyTyping = useEffectEvent(() => {
    const early = searchInput.current?.value;
    if (early !== undefined && early !== text) type(early);
  });
  useEffect(() => takeEarlyTyping(), []);

  const active: ActiveFilter<Search>[] = [
    ...groups.flatMap((group) => group.active),
    ...switches
      .filter(({ on }) => on)
      .map(({ key, label, turn }) => ({ key, label, without: turn(false) })),
  ];

  /** Takes filters off by a button that goes with them. */
  function remove(changes: Partial<Search>) {
    change(changes);
    filterButton.current?.focus();
  }

  const unfilteredHref = hrefOf({ ...current, ...noFilters });
  const wholeListHref = hrefOf({ ...current, ...noFilters, q: "" });
  const filtered = hrefOf(current) !== unfilteredHref;
  const narrowed = hrefOf(current) !== wholeListHref;

  return (
    <>
      <div className="flex flex-col gap-space-3">
        <div className="flex items-center gap-space-3">
          <form
            role="search"
            // For a search sent before the page is ready.
            action={wholeListHref}
            className="min-w-0 flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              searchTyped();
            }}
          >
            <SearchField
              ref={searchInput}
              label={t("search")}
              name="q"
              value={text}
              onChange={(event) => type(event.target.value)}
              onBlur={searchTyped}
              placeholder={searchPlaceholder}
            />
          </form>
          <FilterPanel
            triggerRef={filterButton}
            title={t("filters")}
            doneLabel={doneLabel}
            label={
              <>
                <SlidersHorizontal aria-hidden />
                {t("filter")}
                {active.length > 0 && (
                  <>
                    <span
                      aria-hidden
                      className="min-w-5.5 rounded-pill bg-lavender px-1.5 py-0.5 text-center text-caption font-semibold text-on-accent"
                    >
                      {active.length}
                    </span>
                    <span className="sr-only">
                      {t("filtersOn", { count: active.length })}
                    </span>
                  </>
                )}
              </>
            }
          >
            {groups.map((group) => (
              <Group key={group.key} label={group.label}>
                {group.controls(change)}
              </Group>
            ))}
            {switches.length > 0 && (
              <div className="flex flex-col border-t pt-space-3">
                {switches.map(({ key, label, on, turn }) => (
                  <FilterCheckbox
                    key={key}
                    checked={on}
                    onChange={(wanted) => change(turn(wanted))}
                  >
                    {label}
                  </FilterCheckbox>
                ))}
              </div>
            )}
          </FilterPanel>
        </div>
        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-space-3 gap-y-space-2">
            <ul
              aria-label={t("activeFilters")}
              className="flex min-w-0 flex-wrap gap-space-2"
            >
              {active.map(({ key, label, without }) => (
                <li key={key} className="min-w-0">
                  <button
                    type="button"
                    aria-label={t("removeFilter", { filter: label })}
                    onClick={() => remove(without)}
                    className={cn(
                      chipStyle,
                      "flex max-w-full items-center gap-space-2 pr-space-3 text-left",
                    )}
                  >
                    <span className="min-w-0 break-words">{label}</span>
                    <X aria-hidden className="size-4 shrink-0 text-ink-muted" />
                  </button>
                </li>
              ))}
            </ul>
            <Button variant="text" onClick={() => remove(noFilters)}>
              {t("clearFilters")}
            </Button>
          </div>
        )}
      </div>
      {shownCount === 0 && narrowed && (
        <EmptyState kind="search">
          <Button
            variant="text"
            onClick={() => remove({ ...noFilters, q: "" })}
          >
            {!current.q
              ? t("clearFilters")
              : filtered
                ? t("clearSearchAndFilters")
                : t("clearSearch")}
          </Button>
        </EmptyState>
      )}
    </>
  );
}

function Group({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const labelId = useId();
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex flex-col gap-space-2"
    >
      <span id={labelId} className="text-small leading-none font-semibold">
        {label}
      </span>
      {children}
    </div>
  );
}
