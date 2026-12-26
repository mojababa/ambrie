import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { categories, items, variants } from "@/db/schema";
import { sameName, variantToName } from "@/lib/materials";
import { fromDecimal } from "@/lib/typed-numbers";
import { normalizeColor, normalizeFieldValues } from "@/lib/variant-values";
import type { WorkspaceContext, WorkspaceScope } from "@/server/context";
import type { StorageContext, Upload, UploadError } from "@/server/files/files";
import {
  recordStartingStock,
  validateStartingStock,
  type StartingStockInput,
} from "@/server/ledger/transactions";
import { tidyNotes } from "@/server/notes";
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
  skeinSize,
  validateItemDetails,
  type Item,
  type ItemDetails,
  type ItemInputError,
  type Variant,
} from "./items";
import { parseThreshold } from "./low-stock";
import { checkPhoto, recordPhoto, setPhoto } from "./photos";
import { isId } from "./values";

/** What the maker enters to add something to the inventory. */
export type AddInput = ItemDetails &
  StartingStockInput & {
    categoryId: string;
    /**
     * The item the form was opened for, or matched `name` with. It decides
     * between items of the same name, and only while the name is its own.
     */
    itemId?: string;
    /** May be blank for a new item's variant: the item has no variations. */
    variantName?: string;
    /** For the item's only variant, when that has no name yet. */
    existingVariantName?: string;
    color: string;
    /** Uploaded to where `preparePhotoUpload` said; left out for none. */
    photo?: Upload;
    fieldValues?: Record<string, string>;
    /** Blank to use the category's default. */
    lowStockThreshold?: string;
    notes?: string;
  };

/** Refusals of the inputs, each keyed by its name in `AddInput`. */
type AddInputError =
  | ItemInputError
  | "category-required"
  | "variant-name-required"
  | "color-required"
  | "invalid-color"
  | UploadError
  | "invalid-number"
  | "invalid-threshold"
  | "invalid-starting-quantity"
  | "invalid-skein-grams"
  | "price-without-quantity"
  | "invalid-price";

/**
 * Adds a variant to the inventory: to the active item of the category with
 * the name typed, ignoring case, or else to a new one. An item there already
 * keeps its unit and skein size, whatever was sent. Everything is saved, or,
 * with every wrong input refused at once, nothing.
 */
export async function addToInventory(
  ctx: StorageContext,
  input: AddInput,
): Promise<
  Result<
    { itemId: string; variantId: string },
    | "invalid-unit"
    | "invalid-date"
    | "skein-size-unknown"
    | "category-not-found"
    | "category-archived"
    | "item-not-found"
    | "item-archived",
    AddInputError
  >
> {
  const variantName = input.variantName?.trim() ?? "";
  const existingName = input.existingVariantName?.trim() ?? "";
  const color = normalizeColor(input.color);
  const threshold = parseThreshold(input.lowStockThreshold, input.typedIn);
  const photo = await checkPhoto(ctx, input.photo);

  const added = await ctx.db.transaction(async (tx) => {
    const scope = { ...ctx, db: tx };
    const category = await lockCategory(scope, input.categoryId);
    // Without a category that takes it, the rest is checked all the same.
    const found =
      category && !category.archived
        ? await findItem(scope, category.id, input)
        : ok(undefined);
    if (!found.ok) return found;
    const item = found.value;
    const categoryError = !category
      ? "category-not-found"
      : category.archived
        ? "category-archived"
        : undefined;

    const fieldValues = normalizeFieldValues(
      category?.fields ?? [],
      input.fieldValues,
    );
    const checked = item ? undefined : validateItemDetails(input);
    // A new item's too when its other details are refused.
    const gramsPerSkein = item
      ? item.gramsPerSkein
      : skeinSize(input.unit, input.gramsPerSkein) || null;
    const stock = await validateStartingStock(
      scope,
      input,
      fromDecimal(gramsPerSkein),
    );
    const fieldErrors: FieldErrors<AddInputError> = {
      ...color.fieldErrors,
      ...fieldValues.fieldErrors,
      ...(!stock.ok && stock.fieldErrors),
    };
    const chosen = Boolean(input.categoryId);
    if (!chosen) fieldErrors.categoryId = "category-required";
    if (!photo.ok) fieldErrors.photo = photo.error;
    if (!threshold.ok) fieldErrors.lowStockThreshold = threshold.error;
    Object.assign(fieldErrors, checked?.fieldErrors);
    if (item && !variantName) fieldErrors.variantName = "variant-name-required";
    if (item?.unnamedVariantId && !existingName) {
      fieldErrors.existingVariantName = "variant-name-required";
    }
    const refused = refuseFields(
      fieldErrors,
      (chosen ? categoryError : undefined) ??
        checked?.error ??
        (stock.ok ? undefined : stock.error),
    );
    if (refused) return refused;

    const file = await recordPhoto(scope, photo.ok ? photo.value : undefined);
    if (!file.ok) return refuseFields({ photo: file.error })!;

    if (item?.unnamedVariantId) {
      await tx
        .update(variants)
        .set({ name: existingName })
        .where(
          and(
            eq(variants.id, item.unnamedVariantId),
            eq(variants.workspaceId, ctx.workspaceId),
          ),
        );
    }
    let itemId = item?.id;
    if (!itemId) {
      const [created] = await tx
        .insert(items)
        .values({
          workspaceId: ctx.workspaceId,
          categoryId: category!.id,
          ...checked!.details!,
        })
        .returning({ id: items.id });
      itemId = created.id;
    }
    const [variant] = await tx
      .insert(variants)
      .values({
        workspaceId: ctx.workspaceId,
        itemId,
        name: variantName,
        color: color.normalized,
        fieldValues: fieldValues.normalized,
        notes: tidyNotes(input.notes ?? ""),
        lowStockThreshold: threshold.ok ? threshold.value : null,
      })
      .returning({ id: variants.id });
    // Its first: there is none to clean up after.
    if (file.value) await setPhoto(scope, variant.id, file.value);
    if (stock.ok) await recordStartingStock(scope, variant.id, stock.value);
    return ok({ itemId, variantId: variant.id });
  });
  // It may start out low already.
  if (added.ok) await refreshLowStock(ctx, [added.value.variantId]);
  return added;
}

/**
 * The category, locked until the transaction ends: additions to it take
 * turns, so the same name sent twice at once makes one item, and it isn't
 * archived or deleted meanwhile.
 */
async function lockCategory(scope: WorkspaceScope, id: string) {
  if (!isId(id)) return undefined;
  await scope.db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(eq(categories.id, id), eq(categories.workspaceId, scope.workspaceId)),
    )
    .for("no key update");
  return getCategory(scope, id);
}

/**
 * The category's item that `input` adds a variant to, locked against
 * archiving and other changes to its variants; undefined for a new one.
 * `unnamedVariantId` is its only active variant, when that has no name.
 */
async function findItem(
  scope: WorkspaceScope,
  categoryId: string,
  { itemId, name }: Pick<AddInput, "itemId" | "name">,
): Promise<
  Result<
    | { id: string; gramsPerSkein: string | null; unnamedVariantId?: string }
    | undefined,
    "item-not-found" | "item-archived"
  >
> {
  const inCategory = await scope.db
    .select({ id: items.id, name: items.name, archivedAt: items.archivedAt })
    .from(items)
    .where(
      and(
        eq(items.workspaceId, scope.workspaceId),
        eq(items.categoryId, categoryId),
      ),
    )
    .orderBy(asc(items.createdAt), asc(items.id));
  const picked = inCategory.find((item) => item.id === itemId);
  if (itemId && !picked) return err("item-not-found");
  const match =
    picked && sameName(picked.name, name)
      ? picked
      : inCategory.find(
          (item) => !item.archivedAt && sameName(item.name, name),
        );
  if (!match) return ok(undefined);

  const [item] = await scope.db
    .select({
      id: items.id,
      gramsPerSkein: items.gramsPerSkein,
      archivedAt: items.archivedAt,
    })
    .from(items)
    .where(
      and(eq(items.id, match.id), eq(items.workspaceId, scope.workspaceId)),
    )
    .for("update");
  if (!item) return err("item-not-found");
  if (item.archivedAt) return err("item-archived");
  const active = await scope.db
    .select({ id: variants.id, name: variants.name })
    .from(variants)
    .where(
      and(
        eq(variants.workspaceId, scope.workspaceId),
        eq(variants.itemId, item.id),
        isNull(variants.archivedAt),
      ),
    );
  return ok({
    id: item.id,
    gramsPerSkein: item.gramsPerSkein,
    unnamedVariantId: variantToName(active)?.id,
  });
}

/** An item the maker has, as adding another variant to it starts from it. */
export type ItemToAddTo = Pick<
  Item,
  "id" | "name" | "unit" | "gramsPerSkein" | "metersPerSkein"
> & {
  categoryId: string;
  /** Its active ones, oldest first. */
  variants: Pick<Variant, "id" | "name">[];
};

/**
 * What `addToInventory` can add a variant to: the active items of active
 * categories, by name, and the oldest first of those with the same one.
 */
export async function itemsToAddTo(
  ctx: WorkspaceContext,
): Promise<ItemToAddTo[]> {
  const rows = await ctx.db
    .select({
      item: {
        id: items.id,
        categoryId: items.categoryId,
        name: items.name,
        unit: items.unit,
        gramsPerSkein: items.gramsPerSkein,
        metersPerSkein: items.metersPerSkein,
      },
      variant: { id: variants.id, name: variants.name },
    })
    .from(variants)
    .innerJoin(items, eq(items.id, variants.itemId))
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .where(
      and(
        eq(variants.workspaceId, ctx.workspaceId),
        isNull(variants.archivedAt),
        isNull(items.archivedAt),
        isNull(categories.archivedAt),
      ),
    )
    .orderBy(
      asc(sql`lower(${items.name})`),
      asc(items.createdAt),
      asc(items.id),
      asc(variants.createdAt),
      asc(variants.id),
    );
  const byId = new Map<string, ItemToAddTo>();
  for (const { item, variant } of rows) {
    const known = byId.get(item.id);
    if (known) {
      known.variants.push(variant);
      continue;
    }
    byId.set(item.id, {
      ...item,
      gramsPerSkein: fromDecimal(item.gramsPerSkein),
      metersPerSkein: fromDecimal(item.metersPerSkein),
      variants: [variant],
    });
  }
  return [...byId.values()];
}
