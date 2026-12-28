"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { chipStyle } from "@/components/ui/filter-chips";
import { FilterPanel } from "@/components/ui/filter-panel";
import { SearchField } from "@/components/ui/search-field";
import { isNarrowed, wholeListHref } from "@/lib/list-address";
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
  noMatchesHint,
  doneLabel,
}: {
  search: ListSearch<Search>;
  groups: FilterGroup<Search>[];
  /** Under the groups. */
  switches: FilterSwitch<Search>[];
  /** How many things match. */
  shownCount: number;
  /** What to search for. Left out, the list has no search field. */
  searchPlaceholder?: string;
  /** What to try when nothing matches. */
  noMatchesHint: string;
  /** The button closing the panel on a phone, saying what it leads to. */
  doneLabel: string;
}) {
  const t = useTranslations("ListFilters");
  const filterButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const { current, noFilters, text, setText, searchTyped, change } = search;

  // What was typed before the page could follow it.
  const takeEarlyTyping = useEffectEvent(() => {
    const early = searchInput.current?.value;
    if (early !== undefined && early !== text) setText(early);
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

  // A search sent before the page is ready goes to the whole list, but for
  // what isn't a filter: a form's own address can't hold that.
  const [path, kept] = wholeListHref(search).split("?");

  return (
    <>
      <div className="flex flex-col gap-space-3">
        <div className="flex items-center gap-space-3">
          {searchPlaceholder !== undefined && (
            <form
              role="search"
              action={path}
              className="min-w-0 flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                searchTyped();
              }}
            >
              {[...new URLSearchParams(kept)].map(([name, value]) => (
                <input
                  key={`${name} ${value}`}
                  type="hidden"
                  name={name}
                  value={value}
                />
              ))}
              <SearchField
                ref={searchInput}
                label={t("search")}
                name="q"
                value={text}
                onChange={(event) => setText(event.target.value)}
                onBlur={searchTyped}
                placeholder={searchPlaceholder}
              />
            </form>
          )}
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
              <div
                className={cn(
                  "flex flex-col",
                  groups.length > 0 && "border-t pt-space-3",
                )}
              >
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
      {shownCount === 0 && isNarrowed(search) && (
        <EmptyState kind="search" hint={noMatchesHint}>
          <Button
            variant="text"
            onClick={() => remove({ ...noFilters, q: "" })}
          >
            {!current.q
              ? t("clearFilters")
              : isNarrowed({ ...search, current: { ...current, q: "" } })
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
