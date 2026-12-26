"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useId,
  useOptimistic,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { chipStyle } from "@/components/ui/filter-chips";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterPanel } from "@/components/ui/filter-panel";
import { SearchField } from "@/components/ui/search-field";
import {
  inCategory,
  inventoryHref,
  isNarrowed,
  noFilters,
  type InventorySearch,
} from "@/lib/inventory-search";
import { cn } from "@/lib/utils";
import type { FieldValueCount } from "@/server/inventory/browse";
import type { Category, CategoryField } from "@/server/inventory/categories";

import { LowStockBanner } from "./low-stock-banner";
import type { LowStockNames } from "./variant-name";

/** How long typing pauses before the results follow it. */
const typingPause = 250;

/**
 * What's running low, the inventory's search, its Filter button with the
 * panel it opens, and the filters that are on, with a way out when nothing
 * matches. The address holds them all, and changes with each tick and as the
 * maker types; the page then shows what matches.
 */
export function InventoryFilters({
  current,
  categories,
  counts,
  shownCount,
  low,
}: {
  /** What the address asks for. */
  current: InventorySearch;
  /** Every category, archived ones included. */
  categories: Pick<Category, "id" | "name" | "archived" | "fields">[];
  /** The values in use of the chosen category's fields, by field id. */
  counts: Record<string, FieldValueCount[]>;
  /** How many variants match. */
  shownCount: number;
  /** What's running low in the whole inventory. */
  low: LowStockNames;
}) {
  const t = useTranslations("Inventory");
  const format = useFormatter();
  const router = useRouter();
  const filterButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  // A tick shows at once, before the page follows the address.
  const [filters, setFilters] = useOptimistic(current);
  const [adding, setAdding] = useOptimistic(false);
  // What's typed but isn't in the address yet; null when all of it is.
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? filters.q;

  function goTo(next: InventorySearch, { inPlace = false } = {}) {
    setTyped(null);
    const href = inventoryHref(next);
    if (href === inventoryHref(filters)) return;
    startTransition(() => {
      setFilters(next);
      // A history entry still on its way is lost to the next address: that
      // one has to add it instead, or Back would skip a step.
      if (inPlace && !adding) {
        router.replace(href, { scroll: false });
      } else {
        setAdding(true);
        router.push(href, { scroll: false });
      }
    });
  }

  /** Changes the filters, along with what's typed so far. */
  const change = (changes: Partial<InventorySearch>) =>
    goTo({ ...filters, q: text, ...changes });

  /** Typing changes the address in place: Back doesn't undo it by letter. */
  function searchTyped() {
    if (typed !== null) goTo({ ...filters, q: typed }, { inPlace: true });
  }

  const onTypingPause = useEffectEvent(searchTyped);
  useEffect(() => {
    if (typed === null) return;
    const pause = setTimeout(onTypingPause, typingPause);
    return () => clearTimeout(pause);
  }, [typed]);

  // What was typed before the page could follow it.
  const takeEarlyTyping = useEffectEvent(() => {
    const early = searchInput.current?.value;
    if (early !== undefined && early !== text) setTyped(early);
  });
  useEffect(() => takeEarlyTyping(), []);

  const category = categories.find(({ id }) => id === filters.category);
  // The fields to filter by, with their values in use, and those ticked that
  // aren't. The counts are of the category in the address, until it follows.
  const offeredFields = (category?.fields ?? []).flatMap((field) => {
    const inUse = category?.id === current.category ? counts[field.id] : [];
    const values = [...(inUse ?? [])];
    for (const value of filters.fieldValues[field.id] ?? []) {
      if (!values.some((other) => other.value === value)) {
        values.push({ value, count: 0 });
      }
    }
    return values.length ? [{ field, values }] : [];
  });

  const valueLabel = (field: CategoryField, value: string) =>
    field.kind === "number" && Number.isFinite(Number(value))
      ? format.number(Number(value))
      : value;
  /** The field values wanted once `value` is, or isn't, among them. */
  const withValue = (fieldId: string, value: string, wanted: boolean) => {
    const others = (filters.fieldValues[fieldId] ?? []).filter(
      (other) => other !== value,
    );
    return {
      ...filters.fieldValues,
      [fieldId]: wanted ? [...others, value] : others,
    };
  };
  /** An archived category is only there to choose among what's archived. */
  const withoutArchived: Partial<InventorySearch> = {
    archived: false,
    ...(category?.archived && inCategory("")),
  };

  /** The filters that are on, each with what taking it off changes. */
  const active: {
    key: string;
    label: string;
    without: Partial<InventorySearch>;
  }[] = [
    ...(filters.category
      ? [
          {
            key: "category",
            label: category?.name ?? t("deletedCategory"),
            without: inCategory(""),
          },
        ]
      : []),
    ...(category?.fields ?? []).flatMap((field) =>
      (filters.fieldValues[field.id] ?? []).map((value) => ({
        key: `${field.id} ${value}`,
        label: t("fieldFilter", {
          field: field.name,
          value: valueLabel(field, value),
        }),
        without: { fieldValues: withValue(field.id, value, false) },
      })),
    ),
    ...(filters.lowStock
      ? [{ key: "low", label: t("lowStock"), without: { lowStock: false } }]
      : []),
    ...(filters.archived
      ? [
          {
            key: "archived",
            label: t("archivedOnly"),
            without: withoutArchived,
          },
        ]
      : []),
  ];

  /** Takes filters off by a button that goes with them. */
  function remove(changes: Partial<InventorySearch>) {
    change(changes);
    filterButton.current?.focus();
  }

  return (
    <>
      {low.names.length > 0 && (
        <LowStockBanner
          low={low}
          shownAlone={filters.lowStock}
          // The search and other filters could hide what it names, or some
          // of everything.
          onToggle={() =>
            goTo({ ...noFilters, q: "", lowStock: !filters.lowStock })
          }
        />
      )}
      <div className="flex flex-col gap-space-3">
        <div className="flex items-center gap-space-3">
          <form
            role="search"
            action="/inventory"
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
              onChange={(event) => setTyped(event.target.value)}
              onBlur={searchTyped}
              placeholder={t("searchPlaceholder")}
            />
          </form>
          <FilterPanel
            triggerRef={filterButton}
            title={t("filters")}
            doneLabel={t("showResults", { count: shownCount })}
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
            <FilterGroup
              label={t("category")}
              className="flex-row flex-wrap gap-space-2"
            >
              {[
                { id: "", name: t("all") },
                ...categories.filter(
                  ({ archived }) => filters.archived || !archived,
                ),
              ].map(({ id, name }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === filters.category}
                  onClick={() => {
                    if (id !== filters.category) {
                      change(inCategory(id));
                    }
                  }}
                  className={chipStyle}
                >
                  {name}
                </button>
              ))}
            </FilterGroup>
            {offeredFields.map(({ field, values }) => (
              <FilterGroup key={field.id} label={field.name}>
                {values.map(({ value, count }) => (
                  <FilterCheckbox
                    key={value}
                    checked={
                      filters.fieldValues[field.id]?.includes(value) ?? false
                    }
                    onChange={(wanted) =>
                      change({
                        fieldValues: withValue(field.id, value, wanted),
                      })
                    }
                  >
                    <span className="min-w-0 flex-1 break-words">
                      {valueLabel(field, value)}
                    </span>
                    <span aria-hidden className="text-ink-muted tabular-nums">
                      {format.number(count)}
                    </span>
                    <span className="sr-only">
                      {t("variantCount", { count })}
                    </span>
                  </FilterCheckbox>
                ))}
              </FilterGroup>
            ))}
            <div className="flex flex-col border-t pt-space-3">
              <FilterCheckbox
                checked={filters.lowStock}
                onChange={(lowStock) => change({ lowStock })}
              >
                {t("lowStock")}
              </FilterCheckbox>
              <FilterCheckbox
                checked={filters.archived}
                onChange={(archived) =>
                  change(archived ? { archived } : withoutArchived)
                }
              >
                {t("archivedOnly")}
              </FilterCheckbox>
            </div>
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
      {shownCount === 0 && isNarrowed(current) && (
        <EmptyState kind="search">
          <Button
            variant="text"
            onClick={() => remove({ ...noFilters, q: "" })}
          >
            {!current.q
              ? t("clearFilters")
              : isNarrowed({ ...current, q: "" })
                ? t("clearSearchAndFilters")
                : t("clearSearch")}
          </Button>
        </EmptyState>
      )}
    </>
  );
}

function FilterGroup({
  label,
  className,
  children,
}: {
  label: string;
  /** Of the box around the choices. */
  className?: string;
  children: ReactNode;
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
      <div className={cn("flex flex-col", className)}>{children}</div>
    </div>
  );
}

function FilterCheckbox({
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
