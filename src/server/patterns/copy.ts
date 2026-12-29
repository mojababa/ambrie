import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { createTranslator } from "next-intl";

import type { Executor } from "@/db/client";
import {
  patternAttachments,
  patternLinks,
  patternMaterialSlots,
  patternParts,
  patternRows,
  patterns,
} from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { messages } from "@/i18n/messages";
import {
  copyFiles,
  copyingFiles,
  workspaceFiles,
  type CopiedFiles,
  type StorageContext,
  type TxStorage,
} from "@/server/files/files";
import { err, ok, type Result } from "@/server/result";

import { getAttachments } from "./attachments";
import { lockPattern } from "./pattern-lock";

// Making a copy of a pattern: a second pattern with everything the first
// has, sharing none of it: its files are copied in storage too, so that
// either can be deleted. Each record but a file is copied as it's stored, whatever its columns, so that one added later is copied too.

/** What a copied record gets anew, from its columns' defaults. */
const anew = { id: undefined, createdAt: undefined, updatedAt: undefined };

/**
 * Adds a copy of the pattern `id` to the workspace, named as one in
 * `locale`. It's active and not tested, whatever the original is. Projects
 * and offers stay with the original.
 */
export async function copyPattern(
  ctx: StorageContext,
  { id, locale }: { id: string; locale: Locale },
): Promise<Result<{ id: string }, "not-found">> {
  const t = createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Patterns.copy",
  });
  return copyingFiles(ctx, async (tx, discardOnRollback) => {
    // Locked, so that the original holds still while it's copied.
    if (!(await lockPattern(tx, id))) return err("not-found");
    const [original] = await tx.db
      .select()
      .from(patterns)
      .where(eq(patterns.id, id));
    const [copy] = await tx.db
      .insert(patterns)
      .values({
        ...original,
        ...anew,
        name: t("name", { name: original.name }),
        tested: false,
        archivedAt: null,
      })
      .returning({ id: patterns.id });
    await copyWritten(tx.db, id, copy.id);
    await copyAttachments(tx, id, copy.id, discardOnRollback);
    return ok(copy);
  });
}

/** Copies the links, requirements, and parts with their rows, in their order. */
async function copyWritten(db: Executor, from: string, patternId: string) {
  const links = await db
    .select()
    .from(patternLinks)
    .where(eq(patternLinks.patternId, from));
  if (links.length) {
    await db
      .insert(patternLinks)
      .values(links.map((link) => ({ ...link, ...anew, patternId })));
  }

  // Not checked as a new requirement is: it keeps what it refers to in the
  // inventory, also once that's archived.
  const slots = await db
    .select()
    .from(patternMaterialSlots)
    .where(eq(patternMaterialSlots.patternId, from));
  if (slots.length) {
    await db
      .insert(patternMaterialSlots)
      .values(slots.map((slot) => ({ ...slot, ...anew, patternId })));
  }

  const parts = await db
    .select()
    .from(patternParts)
    .where(eq(patternParts.patternId, from));
  if (!parts.length) return;
  const partIds = new Map(parts.map((part) => [part.id, randomUUID()]));
  await db.insert(patternParts).values(
    parts.map((part) => ({
      ...part,
      ...anew,
      id: partIds.get(part.id)!,
      patternId,
    })),
  );
  const rows = await db
    .select()
    .from(patternRows)
    .where(inArray(patternRows.partId, [...partIds.keys()]));
  if (rows.length) {
    await db.insert(patternRows).values(
      rows.map((row) => ({
        ...row,
        ...anew,
        partId: partIds.get(row.partId)!,
      })),
    );
  }
}

/** Copies the attached files, in their order, with the cover. */
async function copyAttachments(
  ctx: TxStorage,
  from: string,
  patternId: string,
  discardOnRollback: (discard: CopiedFiles["discard"]) => void,
) {
  const attached = await getAttachments(ctx, from);
  const { copies, discard } = await copyFiles(
    ctx,
    workspaceFiles(ctx),
    attached.map(({ id }) => id),
  );
  discardOnRollback(discard);
  if (!attached.length) return;
  await ctx.db.insert(patternAttachments).values(
    attached.map(({ id, cover }) => ({
      fileId: copies.get(id)!,
      patternId,
      cover,
    })),
  );
}
