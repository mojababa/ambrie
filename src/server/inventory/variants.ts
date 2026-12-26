import { and, count, eq, isNull, ne } from "drizzle-orm";

import { items, variants } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import type { WorkspaceContext, WorkspaceScope } from "@/server/context";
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
import { deleteUnlessInHistory } from "@/server/history";
import { tidyNotes } from "@/server/notes";
import { parseThreshold } from "./low-stock";
import { isId, normalizeColor, normalizeFieldValues } from "./values";

/** One of the workspace's items, with what its variants are checked against. */
async function findItem(ctx: WorkspaceContext, itemId: string) {
  if (!isId(itemId)) return undefined;
  const [item] = await ctx.db
    .select({
      id: items.id,
      categoryId: items.categoryId,
      archivedAt: items.archivedAt,
    })
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.workspaceId, ctx.workspaceId)));
  if (!item) return undefined;
  const category = await getCategory(ctx, item.categoryId);
  return {
    ...item,
    fields: category!.fields,
    categoryArchived: category!.archived,
  };
}

/** Refusals of a variant's inputs: its name, colour and field values. */
type VariantInputError =
  "name-required" | "color-required" | "invalid-color" | "invalid-number";

/**
 * Adds a variant to an item, e.g. another colour of a yarn. Added variants
 * need a name to tell them apart.
 */
export async function addVariant(
  ctx: WorkspaceContext,
  input: {
    itemId: string;
    name: string;
    color: string;
    fieldValues?: Record<string, string>;
  },
): Promise<
  Result<
    { id: string },
    "item-not-found" | "item-archived" | "category-archived",
    VariantInputError
  >
> {
  const name = input.name.trim();
  const item = await findItem(ctx, input.itemId);
  const fieldValues = normalizeFieldValues(
    item?.fields ?? [],
    input.fieldValues,
  );
  const color = normalizeColor(input.color);
  const fieldErrors: FieldErrors<VariantInputError> = {
    ...color.fieldErrors,
    ...fieldValues.fieldErrors,
  };
  if (!name) fieldErrors.name = "name-required";
  const refused = refuseFields(
    fieldErrors,
    !item
      ? "item-not-found"
      : item.archivedAt
        ? "item-archived"
        : item.categoryArchived
          ? "category-archived"
          : undefined,
  );
  if (refused) return refused;

  const [variant] = await ctx.db
    .insert(variants)
    .values({
      workspaceId: ctx.workspaceId,
      itemId: item!.id,
      name,
      color: color.normalized,
      fieldValues: fieldValues.normalized,
    })
    .returning({ id: variants.id });
  // It starts out of stock, which may already be low.
  await refreshLowStock(ctx, [variant.id]);
  return ok({ id: variant.id });
}

/**
 * Changes a variant's name, colour, field values and notes. The only variant
 * of an item may stay unnamed; once there are others, each needs a name.
 */
export async function updateVariant(
  ctx: WorkspaceContext,
  input: {
    id: string;
    name: string;
    color: string;
    fieldValues: Record<string, string>;
    /** Blank for none; left out to keep those it has. */
    notes?: string;
  },
): Promise<Result<undefined, "not-found", VariantInputError>> {
  const variant = await findVariant(ctx, input.id);
  if (!variant) return err("not-found");
  const item = await findItem(ctx, variant.itemId);
  const fieldValues = normalizeFieldValues(item!.fields, input.fieldValues);
  const color = normalizeColor(input.color);
  const fieldErrors: FieldErrors<VariantInputError> = {
    ...color.fieldErrors,
    ...fieldValues.fieldErrors,
  };
  const name = input.name.trim();
  if (!name && (await otherVariantCount(ctx, variant)) > 0) {
    fieldErrors.name = "name-required";
  }
  const refused = refuseFields(fieldErrors);
  if (refused) return refused;

  await ctx.db
    .update(variants)
    .set({
      name,
      color: color.normalized,
      fieldValues: fieldValues.normalized,
      notes: input.notes === undefined ? undefined : tidyNotes(input.notes),
    })
    .where(theVariant(ctx, variant.id));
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
  return and(eq(variants.id, id), eq(variants.workspaceId, scope.workspaceId));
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
  ctx: WorkspaceContext,
  id: string,
  { withItem = false }: LastVariant = {},
) {
  return deleteUnlessInHistory(() =>
    ctx.db.transaction(
      async (tx): Promise<Result<undefined, "not-found" | "last-variant">> => {
        const scope = { db: tx, workspaceId: ctx.workspaceId };
        const variant = await lockVariantItem(scope, id);
        if (!variant) return err("not-found");
        // An archived variant can go: the item keeps its active ones.
        const active = !variant.archivedAt;
        if (!(await otherVariantCount(scope, variant, { active }))) {
          return withItem
            ? removeItem(scope, variant.itemId)
            : err("last-variant");
        }
        await tx.delete(variants).where(theVariant(scope, variant.id));
        return ok();
      },
    ),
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
  return variant;
}
