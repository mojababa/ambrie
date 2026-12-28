import {
  and,
  asc,
  count,
  countDistinct,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import {
  files,
  patternAttachments,
  patternLinks,
  patternParts,
  patternRows,
  patterns,
  projects,
} from "@/db/schema";
import { fileKinds } from "@/lib/files";
import { countMismatch } from "@/lib/notation/count-mismatch";
import { parseCrochetRow } from "@/lib/notation/crochet";
import type { Terminology } from "@/lib/notation/terminology";
import {
  patternContentTypes,
  patternDifficulties,
  type PatternContentType,
  type PatternDifficulty,
  type PatternView,
} from "@/lib/patterns";
import {
  finishedStatuses,
  reservingStatuses,
  type ProjectStatus,
} from "@/lib/projects";
import { fromDecimal } from "@/lib/typed-numbers";
import type { WorkspaceContext } from "@/server/context";
import { containing } from "@/server/search";

import type { Pattern } from "./patterns";

export type BrowseFilter = {
  /** Only the patterns of this view. Without one, tested or not. */
  view?: PatternView;
  /** Part of a pattern's name or overview. */
  search?: string;
  /** Only patterns of one of these difficulties; any when there are none. */
  difficulties?: readonly PatternDifficulty[];
  /** Only patterns holding one of these; whatever they hold when none. */
  contents?: readonly PatternContentType[];
  /** Show only archived patterns instead of only those that aren't. */
  archived?: boolean;
};

export type BrowsedPattern = Pick<
  Pattern,
  "id" | "name" | "difficulty" | "estimatedHours" | "archived"
> & {
  /** The kinds of content it holds, in `patternContentTypes` order. */
  contents: PatternContentType[];
  /** The file id of its cover image, if it has one. */
  coverId: string | null;
};

/** Whether a pattern holds each kind of content. */
const holdsContent: Record<PatternContentType, SQL> = {
  rows: exists(
    sql`(select 1 from ${patternRows} join ${patternParts} on ${patternParts.id} = ${patternRows.partId} where ${patternParts.patternId} = ${patterns.id})`,
  ),
  pdf: exists(
    sql`(select 1 from ${patternAttachments} join ${files} on ${files.id} = ${patternAttachments.fileId} where ${patternAttachments.patternId} = ${patterns.id} and ${files.contentType} in ${fileKinds.pdf.types})`,
  ),
  link: exists(
    sql`(select 1 from ${patternLinks} where ${patternLinks.patternId} = ${patterns.id})`,
  ),
};

/** How many of the rows selected meet `condition`. */
const countWhere = (condition: SQL) =>
  sql`count(*) filter (where ${condition})`.mapWith(Number);

/** The workspace's active patterns, or its archived ones, of a view if any. */
function listedIn(
  ctx: WorkspaceContext,
  { view, archived }: Pick<BrowseFilter, "view" | "archived">,
): SQL[] {
  return [
    eq(patterns.workspaceId, ctx.workspaceId),
    archived ? isNotNull(patterns.archivedAt) : isNull(patterns.archivedAt),
    ...(view ? [eq(patterns.tested, view === "ready")] : []),
  ];
}

/** The workspace's patterns matching `filter`, by name. */
export async function browsePatterns(
  ctx: WorkspaceContext,
  filter: BrowseFilter = {},
): Promise<BrowsedPattern[]> {
  const conditions = listedIn(ctx, filter);
  const search = filter.search?.trim();
  if (search) {
    const likePattern = containing(search);
    conditions.push(
      or(
        ilike(patterns.name, likePattern),
        ilike(patterns.overview, likePattern),
      )!,
    );
  }
  if (filter.difficulties?.length) {
    conditions.push(inArray(patterns.difficulty, [...filter.difficulties]));
  }
  if (filter.contents?.length) {
    conditions.push(or(...filter.contents.map((type) => holdsContent[type]))!);
  }

  const rows = await ctx.db
    .select({
      id: patterns.id,
      name: patterns.name,
      difficulty: patterns.difficulty,
      estimatedHours: patterns.estimatedHours,
      archivedAt: patterns.archivedAt,
      holds: sql<boolean[]>`array[${sql.join(
        patternContentTypes.map((type) => holdsContent[type]),
        sql`, `,
      )}]`,
      coverId: sql<
        string | null
      >`(select ${patternAttachments.fileId} from ${patternAttachments} where ${patternAttachments.patternId} = ${patterns.id} and ${patternAttachments.cover})`,
    })
    .from(patterns)
    .where(and(...conditions))
    .orderBy(asc(sql`lower(${patterns.name})`), asc(patterns.id));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    difficulty: row.difficulty,
    estimatedHours: fromDecimal(row.estimatedHours),
    archived: row.archivedAt !== null,
    contents: patternContentTypes.filter((_, index) => row.holds[index]),
    coverId: row.coverId,
  }));
}

/** What to show of one view. */
type ViewFilter = Omit<BrowseFilter, "view">;

/** A pattern in Ready to make, with what has been made from it. */
export type ReadyPattern = BrowsedPattern & {
  /** How many of its projects are works in progress. */
  worksInProgress: number;
  /** How many of its projects are Finished or Sold. */
  made: number;
};

/** The workspace's patterns in Ready to make matching `filter`, by name. */
export async function browseReadyPatterns(
  ctx: WorkspaceContext,
  filter: ViewFilter = {},
): Promise<ReadyPattern[]> {
  const ready = await browsePatterns(ctx, { ...filter, view: "ready" });
  const countIn = (statuses: readonly ProjectStatus[]) =>
    countWhere(inArray(projects.status, [...statuses]));
  const counts = await ctx.db
    .select({
      patternId: projects.patternId,
      worksInProgress: countIn(reservingStatuses),
      made: countIn(finishedStatuses),
    })
    .from(projects)
    .where(
      and(
        eq(projects.workspaceId, ctx.workspaceId),
        inArray(
          projects.patternId,
          ready.map(({ id }) => id),
        ),
      ),
    )
    .groupBy(projects.patternId);
  const countsOf = new Map(counts.map((row) => [row.patternId, row]));
  return ready.map((pattern) => {
    const { worksInProgress = 0, made = 0 } = countsOf.get(pattern.id) ?? {};
    return { ...pattern, worksInProgress, made };
  });
}

/** A pattern in In the making, with how far it's written. */
export type MakingPattern = BrowsedPattern & {
  parts: number;
  /** In all its parts. */
  rows: number;
  /** How many of its rows state a stitch count they don't add up to. */
  countsToCheck: number;
};

/**
 * The workspace's patterns in In the making matching `filter`, by name,
 * their rows read in `terminology`, as on the edit page.
 */
export async function browseMakingPatterns(
  ctx: WorkspaceContext,
  terminology: Terminology,
  filter: ViewFilter = {},
): Promise<MakingPattern[]> {
  const making = await browsePatterns(ctx, { ...filter, view: "making" });
  const ofThese = and(
    eq(patterns.workspaceId, ctx.workspaceId),
    inArray(
      patterns.id,
      making.map(({ id }) => id),
    ),
  );
  const [written, rowsWithCount] = await Promise.all([
    ctx.db
      .select({
        patternId: patternParts.patternId,
        parts: countDistinct(patternParts.id),
        rows: count(patternRows.id),
      })
      .from(patternParts)
      .innerJoin(patterns, eq(patterns.id, patternParts.patternId))
      .leftJoin(patternRows, eq(patternRows.partId, patternParts.id))
      .where(ofThese)
      .groupBy(patternParts.patternId),
    // Only a row that states a count can be off.
    ctx.db
      .select({
        patternId: patternParts.patternId,
        instruction: patternRows.instruction,
        stitchCount: patternRows.stitchCount,
      })
      .from(patternRows)
      .innerJoin(patternParts, eq(patternParts.id, patternRows.partId))
      .innerJoin(patterns, eq(patterns.id, patternParts.patternId))
      .where(and(ofThese, isNotNull(patternRows.stitchCount))),
  ]);
  const writtenOf = new Map(written.map((row) => [row.patternId, row]));
  const toCheck = new Map<string, number>();
  for (const { patternId, instruction, stitchCount } of rowsWithCount) {
    const row = parseCrochetRow(instruction, terminology);
    if (!countMismatch(row, stitchCount)) continue;
    toCheck.set(patternId, (toCheck.get(patternId) ?? 0) + 1);
  }
  return making.map((pattern) => {
    const { parts = 0, rows = 0 } = writtenOf.get(pattern.id) ?? {};
    const countsToCheck = toCheck.get(pattern.id) ?? 0;
    return { ...pattern, parts, rows, countsToCheck };
  });
}

/** How many active patterns the workspace has in each view. */
export async function countPatternViews(
  ctx: WorkspaceContext,
): Promise<Record<PatternView, number>> {
  const rows = await ctx.db
    .select({ tested: patterns.tested, count: count() })
    .from(patterns)
    .where(and(...listedIn(ctx, {})))
    .groupBy(patterns.tested);
  const having = (tested: boolean) =>
    rows.find((row) => row.tested === tested)?.count ?? 0;
  return { ready: having(true), making: having(false) };
}

/** How many patterns there are of each choice to filter by. */
export type PatternChoiceCounts = {
  difficulties: Record<PatternDifficulty, number>;
  contents: Record<PatternContentType, number>;
};

/**
 * How many of a view's patterns have each difficulty and hold each kind of
 * content, among its active ones or its archived ones. The search and the
 * other filters don't change it.
 */
export async function countPatternChoices(
  ctx: WorkspaceContext,
  { view, archived }: { view: PatternView; archived?: boolean },
): Promise<PatternChoiceCounts> {
  const each = <Choice extends string>(
    choices: readonly Choice[],
    condition: (choice: Choice) => SQL,
  ) =>
    Object.fromEntries(
      choices.map((choice) => [choice, countWhere(condition(choice))]),
    ) as Record<Choice, SQL<number>>;
  const [counts] = await ctx.db
    .select({
      difficulties: each(patternDifficulties, (difficulty) =>
        eq(patterns.difficulty, difficulty),
      ),
      contents: each(patternContentTypes, (type) => holdsContent[type]),
    })
    .from(patterns)
    .where(and(...listedIn(ctx, { view, archived })));
  return counts;
}
