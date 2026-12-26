import { and, count, eq, isNull, ne } from "drizzle-orm";

import { items, variants } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { normalizeColor, normalizeFieldValues } from "@/lib/variant-values";
import type { WorkspaceContext, WorkspaceScope } from "@/server/context";
import type { StorageContext, Upload, UploadError } from "@/server/files/files";
import { refreshLowStock } from "@/server/notifications/notifications";
import {
  err,
  ok,
  refuseFields,
  type FieldErrors,
  type Result,
} from "@/server/result";

import { getCategory } from "./categories";
import {
  archiveItem,
  getItem,
  removeItem,
  restoreItem,
  type Item,
  type Variant,
} from "./items";
import { tidyNotes } from "@/server/notes";
import { parseThreshold } from "./low-stock";
import {
  checkPhoto,
  deletePhotos,
  deleteWithPhotos,
  type CleanUp,
  recordPhoto,
  setPhoto,
} from "./photos";
import { isId } from "./values";

/** The category fields of one of the workspace's items. */
async function fieldsOfItem(scope: WorkspaceScope, itemId: string) {
  const [item] = await scope.db
    .select({ categoryId: items.categoryId })
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.workspaceId, scope.workspaceId)));
  return (await getCategory(scope, item.categoryId))!.fields;
}

/** Refusals of a variant's inputs: its name, colour, photo and field values. */
type VariantInputError =
  | "name-required"
  | "color-required"
  | "invalid-color"
  | "invalid-number"
  | UploadError;

/**
 * Changes a variant's name, colour, photo, field values and notes. The only
 * variant of an item may stay unnamed; once there are others, each needs a
 * name. A photo replaced or removed is deleted, stored file and all.
 */
export async function updateVariant(
  ctx: StorageContext,
  input: {
    id: string;
    name: string;
    color: string;
    /**
     * Uploaded to where `preparePhotoUpload` said; null to remove the one it
     * has, and left out to keep it.
     */
    photo?: Upload | null;
    fieldValues: Record<string, string>;
    /** Blank for none; left out to keep those it has. */
    notes?: string;
  },
): Promise<Result<undefined, "not-found", VariantInputError>> {
  const photo = await checkPhoto(ctx, input.photo);
  const updated = await ctx.db.transaction(async (tx) => {
    const txCtx = { ...ctx, db: tx };
    const variant = await lockVariantItem(txCtx, input.id);
    if (!variant) return err("not-found");
    const fields = await fieldsOfItem(txCtx, variant.itemId);
    const fieldValues = normalizeFieldValues(fields, input.fieldValues);
    const color = normalizeColor(input.color);
    const fieldErrors: FieldErrors<VariantInputError> = {
      ...color.fieldErrors,
      ...fieldValues.fieldErrors,
    };
    const name = input.name.trim();
    if (!name && (await otherVariantCount(txCtx, variant)) > 0) {
      fieldErrors.name = "name-required";
    }
    if (!photo.ok) fieldErrors.photo = photo.error;
    const refused = refuseFields(fieldErrors);
    if (refused) return refused;

    const file = await recordPhoto(txCtx, photo.ok ? photo.value : undefined);
    if (!file.ok) return refuseFields({ photo: file.error })!;

    await tx
      .update(variants)
      .set({
        name,
        color: color.normalized,
        fieldValues: fieldValues.normalized,
        notes: input.notes === undefined ? undefined : tidyNotes(input.notes),
      })
      .where(theVariant(txCtx, variant.id));
    return ok(
      input.photo === undefined
        ? undefined
        : await setPhoto(txCtx, variant.id, file.value),
    );
  });
  if (!updated.ok) return updated;
  await updated.value?.();
  return ok();
}

/**
 * Sets the variant's low-stock threshold, in its item's unit: blank to use
 * its category's default. Its low-stock alert follows.
 */
export async function setLowStockThreshold(
  ctx: WorkspaceContext,
  input: { id: string; threshold: string; typedIn?: Locale },
): Promise<Result<undefined, "not-found", "invalid-threshold">> {
  const threshold = parseThreshold(input.threshold, input.typedIn);
  if (!threshold.ok) return refuseFields({ threshold: threshold.error })!;
  if (!isId(input.id)) return err("not-found");
  const [updated] = await ctx.db
    .update(variants)
    .set({ lowStockThreshold: threshold.value })
    .where(theVariant(ctx, input.id))
    .returning({ id: variants.id });
  if (!updated) return err("not-found");
  await refreshLowStock(ctx, [updated.id]);
  return ok();
}

/** One of the workspace's variants with its stock, and its item. */
export async function getVariant(
  ctx: WorkspaceContext,
  id: string,
): Promise<{ item: Item; variant: Variant } | undefined> {
  const found = await findVariant(ctx, id);
  const item = found && (await getItem(ctx, found.itemId));
  const variant = item?.variants.find((each) => each.id === found!.id);
  return variant && { item: item!, variant };
}

/** The condition picking one of the workspace's variants. */
function theVariant(scope: WorkspaceScope, id: string) {
  return and(eq(variants.id, id), eq(variants.workspaceId, scope.workspaceId))!;
}

async function findVariant(scope: WorkspaceScope, id: string) {
  if (!isId(id)) return undefined;
  const [variant] = await scope.db
    .select({
      id: variants.id,
      itemId: variants.itemId,
      archivedAt: variants.archivedAt,
    })
    .from(variants)
    .where(theVariant(scope, id));
  return variant;
}

/** How many other variants the variant's item has (`active`: not archived). */
async function otherVariantCount(
  scope: WorkspaceScope,
  variant: { id: string; itemId: string },
  { active = false } = {},
) {
  const [{ value }] = await scope.db
    .select({ value: count() })
    .from(variants)
    .where(
      and(
        eq(variants.workspaceId, scope.workspaceId),
        eq(variants.itemId, variant.itemId),
        ne(variants.id, variant.id),
        active ? isNull(variants.archivedAt) : undefined,
      ),
    );
  return value;
}

/**
 * What to do when the variant is its item's last one that isn't archived.
 * An item keeps at least one, so the item goes with it, but only when the
 * maker was told so (`withItem`): otherwise it's refused as "last-variant".
 * It makes no difference to other variants.
 */
type LastVariant = { withItem?: boolean };

/**
 * Hides the variant, keeping it for history. For its item's last active one,
 * hides the item instead (see `LastVariant`).
 */
export async function archiveVariant(
  ctx: WorkspaceContext,
  id: string,
  { withItem = false }: LastVariant = {},
): Promise<Result<undefined, "not-found" | "last-variant">> {
  return ctx.db.transaction(async (tx) => {
    const scope = { db: tx, workspaceId: ctx.workspaceId };
    const variant = await lockVariantItem(scope, id);
    if (!variant) return err("not-found");
    if (!(await otherVariantCount(scope, variant, { active: true }))) {
      return withItem
        ? archiveItem(scope, variant.itemId)
        : err("last-variant");
    }
    await tx
      .update(variants)
      .set({ archivedAt: new Date() })
      .where(theVariant(scope, variant.id));
    return ok();
  });
}

/** Brings an archived variant back, and its item when that is archived. */
export async function restoreVariant(
  ctx: WorkspaceContext,
  id: string,
): Promise<Result<undefined, "not-found">> {
  return ctx.db.transaction(async (tx) => {
    const scope = { db: tx, workspaceId: ctx.workspaceId };
    const variant = await lockVariantItem(scope, id);
    if (!variant) return err("not-found");
    await tx
      .update(variants)
      .set({ archivedAt: null })
      .where(theVariant(scope, variant.id));
    return restoreItem(scope, variant.itemId);
  });
}

/**
 * Deletes the variant, or, for its item's last active one, the item with all
 * its variants (see `LastVariant`). Refused when history refers to any of
 * what would go: archive it instead.
 */
export function deleteVariant(
  ctx: StorageContext,
  id: string,
  { withItem = false }: LastVariant = {},
) {
  return deleteWithPhotos(
    ctx,
    async (txCtx): Promise<Result<CleanUp, "not-found" | "last-variant">> => {
      const variant = await lockVariantItem(txCtx, id);
      if (!variant) return err("not-found");
      // An archived variant can go: the item keeps its active ones.
      const active = !variant.archivedAt;
      if (!(await otherVariantCount(txCtx, variant, { active }))) {
        return withItem
          ? removeItem(txCtx, variant.itemId)
          : err("last-variant");
      }
      const condition = theVariant(txCtx, variant.id);
      const cleanUp = await deletePhotos(txCtx, condition);
      await txCtx.db.delete(variants).where(condition);
      return ok(cleanUp);
    },
  );
}

/**
 * Finds the variant and locks its item, so checks on the item's variants
 * and the change that depends on them happen one at a time.
 */
async function lockVariantItem(scope: WorkspaceScope, id: string) {
  const variant = await findVariant(scope, id);
  if (!variant) return undefined;
  await scope.db
    .select({ id: items.id })
    .from(items)
    .where(
      and(
        eq(items.id, variant.itemId),
        eq(items.workspaceId, scope.workspaceId),
      ),
    )
    .for("update");
  // Again: it may have changed, or gone, while waiting for the lock.
  return findVariant(scope, id);
}
