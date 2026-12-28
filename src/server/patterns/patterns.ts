import { and, asc, eq } from "drizzle-orm";

import type { Tx } from "@/db/client";
import { patternLinks, patterns } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { linkUrl } from "@/lib/pattern-links";
import {
  isPatternDifficulty,
  patternTexts,
  type PatternDifficulty,
  type PatternText,
} from "@/lib/patterns";
import { fromDecimal, parseHours } from "@/lib/typed-numbers";
import type { WorkspaceContext } from "@/server/context";
import {
  deleteFiles,
  workspaceFiles,
  type StorageContext,
} from "@/server/files/files";
import { deleteUnlessInHistory } from "@/server/history";
import { isId } from "@/server/inventory/values";
import {
  err,
  ok,
  refuseFields,
  type FieldErrors,
  type Result,
} from "@/server/result";

import { attachedFileIds } from "./attachments";
import { lockPattern } from "./pattern-lock";

export type PatternLink = { id: string; url: string; label: string };

export type Pattern = {
  id: string;
  name: string;
  difficulty: PatternDifficulty | null;
  estimatedHours: number | null;
  /** Its Notes, as the interface calls them: free text, like the next three. */
  overview: string;
  gauge: string;
  /** The maker's own, besides those of the stitches its rows use. */
  abbreviations: string;
  finishing: string;
  archived: boolean;
  /** In display order. */
  links: PatternLink[];
};

/** A pattern's details as typed in their form. */
type DetailsInput = {
  name: string;
  /** Blank for none. */
  difficulty: string;
  /** Blank for none. */
  estimatedHours: string;
  /** The language the hours were typed in. */
  typedIn?: Locale;
};

/** Links as typed in their form, in display order. */
type LinksInput = readonly { url: string; label: string }[];

/** Refusals of the inputs a pattern's details are typed into. */
type DetailsInputError = "name-required" | "invalid-hours";

/** Refusals of a link's web address, keyed `linkUrl.<position>`. */
type LinkInputError = "link-required" | "invalid-link";

/**
 * The details in `input`, or why they are refused: every wrong input at
 * once. A difficulty that isn't one (only a hand-made form sends one) is
 * refused for the whole form, as `error`.
 */
function checkDetails(input: DetailsInput) {
  const fieldErrors: FieldErrors<DetailsInputError> = {};
  const name = input.name.trim();
  if (!name) fieldErrors.name = "name-required";
  const difficulty = input.difficulty.trim() || null;
  const known = difficulty === null || isPatternDifficulty(difficulty);
  const estimatedHours = input.estimatedHours.trim()
    ? parseHours(input.estimatedHours, input.typedIn)
    : null;
  if (estimatedHours === undefined) {
    fieldErrors.estimatedHours = "invalid-hours";
  }
  return {
    details: { name, difficulty: known ? difficulty : null, estimatedHours },
    error: known ? undefined : ("invalid-difficulty" as const),
    fieldErrors,
  };
}

/** The links in `input`, or why their addresses are refused, all at once. */
function checkLinks(input: LinksInput) {
  const fieldErrors: FieldErrors<LinkInputError> = {};
  const links: { url: string; label: string }[] = [];
  for (const [position, link] of input.entries()) {
    const url = linkUrl(link.url);
    if (url) links.push({ url, label: link.label.trim() });
    else {
      fieldErrors[`linkUrl.${position}`] = link.url.trim()
        ? "invalid-link"
        : "link-required";
    }
  }
  return { links, fieldErrors };
}

/** A free text as typed, but for blank lines around it. */
const trimText = (text: string) => text.replace(/^\s*\n|\s+$/g, "");

/** Adds a pattern to the workspace's collection. */
export async function createPattern(
  ctx: WorkspaceContext,
  input: DetailsInput & { overview: string; links: LinksInput },
): Promise<
  Result<
    { id: string },
    "invalid-difficulty",
    DetailsInputError | LinkInputError
  >
> {
  const { details, error, fieldErrors } = checkDetails(input);
  const { links, fieldErrors: linkErrors } = checkLinks(input.links);
  const refused = refuseFields({ ...fieldErrors, ...linkErrors }, error);
  if (refused) return refused;

  const id = await ctx.db.transaction(async (tx) => {
    const [pattern] = await tx
      .insert(patterns)
      .values({
        workspaceId: ctx.workspaceId,
        ...details,
        overview: trimText(input.overview),
      })
      .returning({ id: patterns.id });
    await insertLinks(tx, pattern.id, links);
    return pattern.id;
  });
  return ok({ id });
}

/** Changes a pattern's name, difficulty and hours. */
export async function updatePatternDetails(
  ctx: WorkspaceContext,
  { id, ...input }: DetailsInput & { id: string },
): Promise<
  Result<undefined, "invalid-difficulty" | "not-found", DetailsInputError>
> {
  const { details, error, fieldErrors } = checkDetails(input);
  const refused = refuseFields(fieldErrors, error);
  if (refused) return refused;
  return changePattern(ctx, id, details);
}

/** Changes those of a pattern's free texts that are given, and no others. */
export async function updatePatternTexts(
  ctx: WorkspaceContext,
  { id, ...input }: { id: string } & Partial<Record<PatternText, string>>,
): Promise<Result<undefined, "not-found">> {
  const texts: Partial<Record<PatternText, string>> = {};
  for (const name of patternTexts) {
    const text = input[name];
    if (text !== undefined) texts[name] = trimText(text);
  }
  return changePattern(ctx, id, texts);
}

/** Sets `change` on the workspace's pattern `id`. */
async function changePattern(
  ctx: WorkspaceContext,
  id: string,
  change: Partial<
    Pick<
      typeof patterns.$inferInsert,
      "name" | "difficulty" | "estimatedHours" | "archivedAt" | PatternText
    >
  >,
): Promise<Result<undefined, "not-found">> {
  if (!isId(id)) return err("not-found");
  const [updated] = await ctx.db
    .update(patterns)
    .set(change)
    .where(and(eq(patterns.id, id), eq(patterns.workspaceId, ctx.workspaceId)))
    .returning({ id: patterns.id });
  return updated ? ok() : err("not-found");
}

/**
 * Replaces a pattern's links with `links`, and gives them as they were
 * saved: their addresses completed, each with its id.
 */
export async function updatePatternLinks(
  ctx: WorkspaceContext,
  input: { id: string; links: LinksInput },
): Promise<Result<PatternLink[], "not-found", LinkInputError>> {
  const { links, fieldErrors } = checkLinks(input.links);
  const refused = refuseFields(fieldErrors);
  if (refused) return refused;

  return ctx.db.transaction(async (tx) => {
    // Locked, so that two saves at once don't both leave their links.
    if (!(await lockPattern({ ...ctx, db: tx }, input.id))) {
      return err("not-found");
    }
    // Nothing refers to a link (projects copy them), so they are replaced
    // rather than matched up.
    await tx.delete(patternLinks).where(eq(patternLinks.patternId, input.id));
    return ok(await insertLinks(tx, input.id, links));
  });
}

async function insertLinks(
  tx: Tx,
  patternId: string,
  links: { url: string; label: string }[],
): Promise<PatternLink[]> {
  if (!links.length) return [];
  return tx
    .insert(patternLinks)
    .values(links.map((link, position) => ({ patternId, ...link, position })))
    .returning({
      id: patternLinks.id,
      url: patternLinks.url,
      label: patternLinks.label,
    });
}

/** One of the workspace's patterns, with its links. */
export async function getPattern(
  ctx: WorkspaceContext,
  id: string,
): Promise<Pattern | undefined> {
  if (!isId(id)) return undefined;
  const [row] = await ctx.db
    .select()
    .from(patterns)
    .where(and(eq(patterns.id, id), eq(patterns.workspaceId, ctx.workspaceId)));
  if (!row) return undefined;
  const links = await ctx.db
    .select({
      id: patternLinks.id,
      url: patternLinks.url,
      label: patternLinks.label,
    })
    .from(patternLinks)
    .where(eq(patternLinks.patternId, row.id))
    .orderBy(asc(patternLinks.position));
  return {
    id: row.id,
    name: row.name,
    difficulty: row.difficulty,
    estimatedHours: fromDecimal(row.estimatedHours),
    overview: row.overview,
    gauge: row.gauge,
    abbreviations: row.abbreviations,
    finishing: row.finishing,
    archived: row.archivedAt !== null,
    links,
  };
}

/** Hides the pattern, keeping it for the projects and offers that use it. */
export function archivePattern(ctx: WorkspaceContext, id: string) {
  return changePattern(ctx, id, { archivedAt: new Date() });
}

/** Brings an archived pattern back. */
export function restorePattern(ctx: WorkspaceContext, id: string) {
  return changePattern(ctx, id, { archivedAt: null });
}

/**
 * Deletes the pattern with its links, material slots, instructions and
 * attached files. Refused when history (a project or offer) refers to it:
 * archive it instead.
 */
export function deletePattern(ctx: StorageContext, id: string) {
  return deleteUnlessInHistory(
    async (): Promise<Result<undefined, "not-found">> => {
      if (!isId(id)) return err("not-found");
      const deleteStored = await ctx.db.transaction(async (tx) => {
        const txCtx = { ...ctx, db: tx };
        if (!(await lockPattern(txCtx, id))) return undefined;
        const fileIds = await attachedFileIds(txCtx, id);
        const [deleted] = await tx
          .delete(patterns)
          .where(
            and(eq(patterns.id, id), eq(patterns.workspaceId, ctx.workspaceId)),
          )
          .returning({ id: patterns.id });
        if (!deleted) return undefined;
        return deleteFiles(txCtx, workspaceFiles(ctx), fileIds);
      });
      if (!deleteStored) return err("not-found");
      // Only once the database has let the pattern go.
      await deleteStored();
      return ok();
    },
  );
}
