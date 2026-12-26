import { and, asc, eq } from "drizzle-orm";

import { categories, items, variantPhotos, variants } from "@/db/schema";
import { lowStockOf, type LowStock, type Thresholds } from "@/lib/low-stock";
import { fromDecimal, parseDecimal } from "@/lib/typed-numbers";
import { isItemUnit, type ItemUnit } from "@/lib/units";
import type { WorkspaceContext, WorkspaceScope } from "@/server/context";
import type { StorageContext, TxStorage } from "@/server/files/files";
import { stockOf, type Stock } from "@/server/ledger/stock";
import {
  err,
  ok,
  refuseFields,
  type FieldErrors,
  type Result,
} from "@/server/result";

import { getCategory, type Category } from "./categories";
import { deletePhotos, deleteWithPhotos, type CleanUp } from "./photos";
import { isId } from "./values";

export type Variant = {
  id: string;
  /** Empty for the default variant of an item without variations. */
  name: string;
  /** The shade it is shown in, as `#rrggbb`. */
  color: string;
  /** Its photo's file id, or null when it has none. */
  photoId: string | null;
  /** By field id; blank values are left out. */
  fieldValues: Record<string, string>;
  /** Free text; empty for none. */
  notes: string;
  archived: boolean;
} & Stock &
  LowStock;

export type Item = {
  id: string;
  name: string;
  unit: ItemUnit;
  gramsPerSkein: number | null;
  metersPerSkein: number | null;
  archived: boolean;
  category: Category;
  /** Oldest first: an item without variations has just its default one. */
  variants: Variant[];
};

export type ItemDetails = {
  name: string;
  unit: string;
  /** Kept only for items counted in skeins; blank for none. */
  gramsPerSkein?: string;
  metersPerSkein?: string;
};

/** Refusals of the inputs an item's details are typed into. */
export type ItemInputError =
  "name-required" | "invalid-grams-per-skein" | "invalid-meters-per-skein";

/**
 * The item's details as stored, or, with the field errors of every wrong
 * input, undefined. A unit that isn't one (only a hand-made form sends
 * one) is refused for the whole form.
 */
export function validateItemDetails(input: ItemDetails): {
  details?: {
    name: string;
    unit: ItemUnit;
    gramsPerSkein: string | null;
    metersPerSkein: string | null;
  };
  fieldErrors: FieldErrors<ItemInputError>;
  error?: "invalid-unit";
} {
  const fieldErrors: FieldErrors<ItemInputError> = {};
  const name = input.name.trim();
  if (!name) fieldErrors.name = "name-required";
  if (!isItemUnit(input.unit)) return { fieldErrors, error: "invalid-unit" };
  const unit = input.unit;
  const gramsPerSkein = skeinSize(unit, input.gramsPerSkein);
  if (gramsPerSkein === false)
    fieldErrors.gramsPerSkein = "invalid-grams-per-skein";
  const metersPerSkein = skeinSize(unit, input.metersPerSkein);
  if (metersPerSkein === false) {
    fieldErrors.metersPerSkein = "invalid-meters-per-skein";
  }
  if (!name || gramsPerSkein === false || metersPerSkein === false) {
    return { fieldErrors };
  }
  return {
    details: { name, unit, gramsPerSkein, metersPerSkein },
    fieldErrors,
  };
}

/** The stored size, null for none, or false when `input` isn't a valid one. */
export function skeinSize(unit: string, input = ""): string | null | false {
  if (unit !== "skein" || !input.trim()) return null;
  const size = parseDecimal(input);
  if (size === undefined || size <= 0 || size >= 1e8) return false;
  return String(size);
}

/** Changes an item's name, unit and skein size. Its category stays. */
export async function updateItem(
  ctx: WorkspaceContext,
  input: ItemDetails & { id: string },
): Promise<Result<undefined, "invalid-unit" | "not-found", ItemInputError>> {
  const { details, fieldErrors, error } = validateItemDetails(input);
  const refused = refuseFields(
    fieldErrors,
    error ?? (isId(input.id) ? undefined : "not-found"),
  );
  if (refused) return refused;

  const [updated] = await ctx.db
    .update(items)
    .set(details!)
    .where(and(eq(items.id, input.id), eq(items.workspaceId, ctx.workspaceId)))
    .returning({ id: items.id });
  return updated ? ok() : err("not-found");
}

/** One of the workspace's items with its category and all its variants. */
export async function getItem(
  ctx: WorkspaceContext,
  id: string,
): Promise<Item | undefined> {
  if (!isId(id)) return undefined;
  const [row] = await ctx.db
    .select({
      id: items.id,
      name: items.name,
      unit: items.unit,
      gramsPerSkein: items.gramsPerSkein,
      metersPerSkein: items.metersPerSkein,
      archivedAt: items.archivedAt,
      categoryId: items.categoryId,
    })
    .from(items)
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .where(and(eq(items.id, id), eq(items.workspaceId, ctx.workspaceId)));
  if (!row) return undefined;

  const [category, variantRows] = await Promise.all([
    getCategory(ctx, row.categoryId),
    ctx.db
      .select({
        id: variants.id,
        name: variants.name,
        color: variants.color,
        photoId: variantPhotos.fileId,
        fieldValues: variants.fieldValues,
        notes: variants.notes,
        lowStockThreshold: variants.lowStockThreshold,
        archivedAt: variants.archivedAt,
      })
      .from(variants)
      .leftJoin(variantPhotos, eq(variantPhotos.variantId, variants.id))
      .where(
        and(
          eq(variants.workspaceId, ctx.workspaceId),
          eq(variants.itemId, row.id),
        ),
      )
      .orderBy(asc(variants.createdAt), asc(variants.id)),
  ]);
  const stock = await stockOf(
    ctx,
    variantRows.map((variant) => variant.id),
  );
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    gramsPerSkein: fromDecimal(row.gramsPerSkein),
    metersPerSkein: fromDecimal(row.metersPerSkein),
    archived: row.archivedAt !== null,
    category: category!,
    variants: variantRows.map(({ archivedAt, lowStockThreshold, ...variant }) =>
      variantWithStock(
        { ...variant, archived: archivedAt !== null },
        stock(variant.id),
        {
          own: fromDecimal(lowStockThreshold),
          categoryDefault: category!.defaultLowStockThreshold,
        },
      ),
    ),
  };
}

/** The variant an item opens on: its first active one, else its first. */
export function firstVariant(item: Pick<Item, "variants">): Variant {
  return item.variants.find((variant) => !variant.archived) ?? item.variants[0];
}

/**
 * Whether the variant takes new stock: neither it, its item nor its category
 * is archived. Recording a transaction checks the same.
 */
export function takesNewStock(item: Item, variant: Variant): boolean {
  return !variant.archived && !item.archived && !item.category.archived;
}

/** A variant as read, with its stock and whether it runs low. */
export function variantWithStock(
  variant: Omit<Variant, keyof Stock | keyof LowStock>,
  stock: Stock,
  thresholds: Thresholds,
): Variant {
  return { ...variant, ...stock, ...lowStockOf(stock.available, thresholds) };
}

/**
 * Hides the item with its variants, keeping them for history. Archived items
 * take no new variants.
 */
export function archiveItem(ctx: WorkspaceScope, id: string) {
  return setItemArchived(ctx, id, new Date());
}

/** Brings an archived item back. */
export function restoreItem(ctx: WorkspaceScope, id: string) {
  return setItemArchived(ctx, id, null);
}

async function setItemArchived(
  ctx: WorkspaceScope,
  id: string,
  archivedAt: Date | null,
): Promise<Result<undefined, "not-found">> {
  if (!isId(id)) return err("not-found");
  const [updated] = await ctx.db
    .update(items)
    .set({ archivedAt })
    .where(and(eq(items.id, id), eq(items.workspaceId, ctx.workspaceId)))
    .returning({ id: items.id });
  return updated ? ok() : err("not-found");
}

/**
 * Deletes the item with its variants. Refused when history refers to any of
 * them: archive it instead.
 */
export function deleteItem(ctx: StorageContext, id: string) {
  return deleteWithPhotos(ctx, (txCtx) => removeItem(txCtx, id));
}

/**
 * Deletes the item with its variants and their photos, for
 * `deleteWithPhotos` to run: throws when history refers to any of them.
 */
export async function removeItem(
  ctx: TxStorage,
  id: string,
): Promise<Result<CleanUp, "not-found">> {
  if (!isId(id)) return err("not-found");
  const theItem = and(
    eq(items.id, id),
    eq(items.workspaceId, ctx.workspaceId),
  )!;
  const [item] = await ctx.db
    .select({ id: items.id })
    .from(items)
    .where(theItem)
    .for("update");
  if (!item) return err("not-found");
  const cleanUp = await deletePhotos(ctx, theItem);
  await ctx.db.delete(items).where(theItem);
  return ok(cleanUp);
}
