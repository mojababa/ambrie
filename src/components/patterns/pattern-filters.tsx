"use client";

import { useTranslations } from "next-intl";

import {
  severalChoices,
  type FilterGroup,
} from "@/components/filters/filter-groups";
import { ListFilters } from "@/components/filters/list-filters";
import { useListSearch } from "@/components/filters/use-list-search";
import {
  noFilters,
  patternsHref,
  type PatternSearch,
} from "@/lib/pattern-search";
import {
  patternContentTypes,
  patternDifficulties,
  type PatternView,
} from "@/lib/patterns";
import type { PatternChoiceCounts } from "@/server/patterns/browse";

import { PatternViewSwitch } from "./pattern-view-switch";
import { PatternsHeader } from "./patterns-header";

/**
 * The pattern list's header, with the switch between its views, and its
 * search and filters: by difficulty, by what patterns hold and by what's
 * archived. They're together so that switching views keeps what was just
 * typed or ticked.
 */
export function PatternFilters({
  current,
  viewCounts,
  choiceCounts,
  shownCount,
}: {
  /** What the address asks for. */
  current: PatternSearch;
  /** How many active patterns each view has. */
  viewCounts: Record<PatternView, number>;
  /** How many patterns of the current view each choice has. */
  choiceCounts: PatternChoiceCounts;
  /** How many patterns match. */
  shownCount: number;
}) {
  const t = useTranslations("Patterns");
  const search = useListSearch({ current, noFilters, hrefOf: patternsHref });
  const { asked } = search;

  /** A group of the choices some pattern has, or that are ticked, if any. */
  function choicesOf<Choice extends string>({
    choices,
    chosen,
    counts,
    ...group
  }: {
    key: string;
    label: string;
    /** All there are, in their order. */
    choices: readonly Choice[];
    chosen: Choice[];
    counts: Record<Choice, number>;
    labelOf: (choice: Choice) => string;
    choose: (choices: Choice[]) => Partial<PatternSearch>;
  }): FilterGroup<PatternSearch>[] {
    const offered = choices.filter(
      (choice) => counts[choice] > 0 || chosen.includes(choice),
    );
    if (!offered.length) return [];
    return [
      severalChoices<PatternSearch, Choice>({
        ...group,
        chosen,
        values: offered.map((value) => ({ value, count: counts[value] })),
        activeLabelOf: (choice) =>
          t("activeFilter", {
            group: group.label,
            choice: group.labelOf(choice),
          }),
        countLabel: (count) => t("patternCount", { count }),
      }),
    ];
  }

  return (
    <>
      <PatternsHeader>
        <PatternViewSwitch search={search} counts={viewCounts} />
      </PatternsHeader>
      <ListFilters
        search={search}
        groups={[
          ...choicesOf({
            key: "difficulty",
            label: t("pattern.difficulty"),
            choices: patternDifficulties,
            chosen: asked.difficulties,
            counts: choiceCounts.difficulties,
            labelOf: (difficulty) => t(`difficulties.${difficulty}`),
            choose: (difficulties) => ({ difficulties }),
          }),
          ...choicesOf({
            key: "content",
            label: t("contains"),
            choices: patternContentTypes,
            chosen: asked.contents,
            counts: choiceCounts.contents,
            labelOf: (type) => t(`contentTypes.${type}`),
            choose: (contents) => ({ contents }),
          }),
        ]}
        switches={[
          {
            key: "archived",
            label: t("archivedOnly"),
            on: asked.archived,
            turn: (archived) => ({ archived }),
          },
        ]}
        shownCount={shownCount}
        searchPlaceholder={t("searchPlaceholder")}
        noMatchesHint={t("noMatchesHint")}
        doneLabel={t("showResults", { count: shownCount })}
      />
    </>
  );
}
