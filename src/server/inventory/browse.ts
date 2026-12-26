import {
  and,
  asc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import {
  categories,
  categoryFields,
  items,
  variantPhotos,
  variants,
} from "@/db/schema";
import { fromDecimal, parseDecimal } from "@/lib/typed-numbers";
import type { WorkspaceContext } from "@/server/context";
import {
  reservationsOf,
  stockOf,
  type Reservation,
} from "@/server/ledger/stock";
import { containing } from "@/server/search";

import { getCategory, type Category, type CategoryField } from "./categories";
import { variantWithStock, type Item, type Variant } from "./items";
import { isId } from "./values";

export type BrowseFilter = {
  /** Part of an item's name, a variant's name or a field value. */
  search?: string;
  categoryId?: string;
  /**
   * Wanted values by field id, e.g. Color: red or blue. A variant has to have
   * one of each field's. Blank ones are ignored.
   */
  fieldValues?: Record<string, string[]>;
  /**
   * Show only what's archived (a variant, or its item or category) instead
   * of only what isn't.
   */
  archived?: boolean;
  /** Show only variants running low (see src/lib/low-stock.ts). */
  lowStock?: boolean;
};

/** A variant in the inventory, with what it is a version of. */
export type BrowsedVariant = Variant & {
  item: Pick<
    Item,
    "id" | "name" | "unit" | "gramsPerSkein" | "metersPerSkein" | "archived"
  > & {
    /**
     * Whether it has variations, i.e. named variants, even when only its
     * unnamed one matches the filter.
     */
    hasVariations: boolean;
  };
  category: Pick<Category, "id" | "name" | "placeholder" | "archived">;
  /** The projects reserving it, the latest moved first. */
  reservations: Reservation[];
};

/**
 * The workspace's variants matching `filter`, by item name and then in the
 * order they were added. A search matching an item's name matches all its
 * variants.
 */
export async function browseInventory(
  ctx: WorkspaceContext,
  filter: BrowseFilter = {},
): Promise<BrowsedVariant[]> {
  const conditions = await filterConditions(ctx, filter);
  if (!conditions) return [];

  const rows = await ctx.db
    .select({
      item: {
        id: items.id,
        name: items.name,
        unit: items.unit,
        gramsPerSkein: items.gramsPerSkein,
        metersPerSkein: items.metersPerSkein,
        archivedAt: items.archivedAt,
        // Besides its default variant, every variant has a name.
        hasVariations: sql<boolean>`exists (select 1 from ${variants} as all_variants where all_variants.item_id = ${items.id} and all_variants.name <> '')`,
      },
      category: {
        id: categories.id,
        name: categories.name,
        placeholder: categories.placeholder,
        defaultLowStockThreshold: categories.defaultLowStockThreshold,
        archivedAt: categories.archivedAt,
      },
      variant: {
        id: variants.id,
        name: variants.name,
        color: variants.color,
        photoId: variantPhotos.fileId,
        fieldValues: variants.fieldValues,
        notes: variants.notes,
        lowStockThreshold: variants.lowStockThreshold,
        archivedAt: variants.archivedAt,
      },
    })
    .from(variants)
    .innerJoin(items, eq(items.id, variants.itemId))
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .leftJoin(variantPhotos, eq(variantPhotos.variantId, variants.id))
    .where(and(eq(variants.workspaceId, ctx.workspaceId), ...conditions))
    .orderBy(
      asc(sql`lower(${items.name})`),
      asc(items.id),
      asc(variants.createdAt),
      asc(variants.id),
    );

  const variantIds = rows.map((row) => row.variant.id);
  const [stock, reservations] = await Promise.all([
    stockOf(ctx, variantIds),
    reservationsOf(ctx, variantIds),
  ]);
  const browsed = rows.map(({ item, category, variant }) => ({
    ...variantWithStock(
      {
        id: variant.id,
        name: variant.name,
        color: variant.color,
        photoId: variant.photoId,
        fieldValues: variant.fieldValues,
        notes: variant.notes,
        archived: variant.archivedAt !== null,
      },
      stock(variant.id),
      {
        own: fromDecimal(variant.lowStockThreshold),
        categoryDefault: fromDecimal(category.defaultLowStockThreshold),
      },
    ),
    item: {
      id: item.id,
      name: item.name,
      unit: item.unit,
      gramsPerSkein: fromDecimal(item.gramsPerSkein),
      metersPerSkein: fromDecimal(item.metersPerSkein),
      archived: item.archivedAt !== null,
      hasVariations: item.hasVariations,
    },
    category: {
      id: category.id,
      name: category.name,
      placeholder: category.placeholder,
      archived: category.archivedAt !== null,
    },
    reservations: reservations(variant.id),
  }));
  // Whether a variant runs low depends on its stock, known only now.
  return filter.lowStock
    ? browsed.filter((variant) => variant.lowStock)
    : browsed;
}

/** That a variant, its item or its category is archived, or that none is. */
function archivedCondition(archived: boolean): SQL {
  return archived
    ? or(
        isNotNull(variants.archivedAt),
        isNotNull(items.archivedAt),
        isNotNull(categories.archivedAt),
      )!
    : and(
        isNull(variants.archivedAt),
        isNull(items.archivedAt),
        isNull(categories.archivedAt),
      )!;
}

/** The query conditions for `filter`, or undefined when nothing can match. */
async function filterConditions(
  ctx: WorkspaceContext,
  filter: BrowseFilter,
): Promise<SQL[] | undefined> {
  const conditions: SQL[] = [archivedCondition(filter.archived ?? false)];

  const search = filter.search?.trim();
  if (search) {
    const pattern = containing(search);
    // Numbers are stored with a decimal point; Serbian writes 3,5.
    const numberPattern = containing(search.replace(",", "."));
    conditions.push(
      or(
        ilike(items.name, pattern),
        ilike(variants.name, pattern),
        sql`exists (select 1 from ${categoryFields} where ${categoryFields.categoryId} = ${items.categoryId} and ${variants.fieldValues} ->> ${categoryFields.id}::text ilike case ${categoryFields.kind} when 'number' then ${numberPattern} else ${pattern} end)`,
      )!,
    );
  }

  if (filter.categoryId) {
    if (!isId(filter.categoryId)) return undefined;
    conditions.push(eq(items.categoryId, filter.categoryId));
  }

  const wanted = Object.entries(filter.fieldValues ?? {})
    .map(
      ([fieldId, values]) =>
        [fieldId, values.map((value) => value.trim()).filter(Boolean)] as const,
    )
    .filter(([, values]) => values.length);
  if (wanted.length) {
    const fieldIds = wanted.map(([fieldId]) => fieldId);
    if (!fieldIds.every(isId)) return undefined;
    const fields = await ctx.db
      .select({ id: categoryFields.id, kind: categoryFields.kind })
      .from(categoryFields)
      .innerJoin(categories, eq(categories.id, categoryFields.categoryId))
      .where(
        and(
          inArray(categoryFields.id, fieldIds),
          eq(categories.workspaceId, ctx.workspaceId),
        ),
      );
    const kinds = new Map(fields.map((field) => [field.id, field.kind]));
    for (const [fieldId, values] of wanted) {
      const kind = kinds.get(fieldId);
      if (!kind) return undefined;
      const stored = sql`${variants.fieldValues} ->> ${fieldId}`;
      const matches = values.flatMap((value) => {
        if (kind !== "number") return sql`lower(${stored}) = lower(${value})`;
        const number = parseDecimal(value);
        return number === undefined ? [] : sql`${stored} = ${String(number)}`;
      });
      if (!matches.length) return undefined;
      conditions.push(or(...matches)!);
    }
  }
  return conditions;
}

/** Equal for the values of `field` that a filter takes as the same. */
function sameValueKey(field: CategoryField, value: string): string {
  return field.kind === "number"
    ? String(parseDecimal(value) ?? value)
    : value.trim().toLowerCase();
}

/**
 * The `wanted` values of `field`, each once and written as `inUse` has it: an
 * address may ask for one in another case, or for a number with a comma.
 */
export function asInUse(
  field: CategoryField,
  wanted: string[],
  inUse: FieldValueCount[] = [],
): string[] {
  const byKey = new Map(
    wanted.map((value) => [sameValueKey(field, value), value.trim()]),
  );
  for (const { value } of inUse) {
    const key = sameValueKey(field, value);
    if (byKey.has(key)) byKey.set(key, value);
  }
  return [...byKey.values()];
}

/** A field value in use, and how many variants have it. */
export type FieldValueCount = { value: string; count: number };

/**
 * What a category's field filters offer: the values its variants have, by
 * field id, with how many have each. Like `browseInventory`, among those
 * not archived, or only those archived.
 */
export async function fieldValueCounts(
  ctx: WorkspaceContext,
  categoryId: string,
  { archived = false }: Pick<BrowseFilter, "archived"> = {},
): Promise<Record<string, FieldValueCount[]>> {
  return valuesInUse(ctx, categoryId, archivedCondition(archived));
}

/**
 * The values to suggest for each of a category's fields, by field id: those
 * in use among variants that aren't archived, even when the category is.
 */
export async function fieldValueOptions(
  ctx: WorkspaceContext,
  categoryId: string,
): Promise<Record<string, string[]>> {
  const inUse = await valuesInUse(
    ctx,
    categoryId,
    and(isNull(items.archivedAt), isNull(variants.archivedAt))!,
  );
  return Object.fromEntries(
    Object.entries(inUse).map(([fieldId, values]) => [
      fieldId,
      values.map(({ value }) => value),
    ]),
  );
}

/**
 * The values of each of a category's fields among its variants meeting
 * `condition`. Sorted, each once (ignoring case, as first written); fields
 * without any are left out.
 */
async function valuesInUse(
  ctx: WorkspaceContext,
  categoryId: string,
  condition: SQL,
): Promise<Record<string, FieldValueCount[]>> {
  const category = await getCategory(ctx, categoryId);
  if (!category) return {};
  const rows = await ctx.db
    .select({ fieldValues: variants.fieldValues })
    .from(variants)
    .innerJoin(items, eq(items.id, variants.itemId))
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .where(
      and(
        eq(items.workspaceId, ctx.workspaceId),
        eq(items.categoryId, category.id),
        condition,
      ),
    )
    .orderBy(asc(variants.createdAt), asc(variants.id));

  const inUse: Record<string, FieldValueCount[]> = {};
  for (const field of category.fields) {
    const byKey = new Map<string, FieldValueCount>();
    for (const { fieldValues } of rows) {
      const value = fieldValues[field.id];
      if (!value) continue;
      const same = byKey.get(sameValueKey(field, value));
      if (same) same.count += 1;
      else byKey.set(sameValueKey(field, value), { value, count: 1 });
    }
    if (byKey.size) {
      inUse[field.id] = [...byKey.values()].sort((a, b) =>
        field.kind === "number"
          ? Number(a.value) - Number(b.value)
          : a.value.localeCompare(b.value),
      );
    }
  }
  return inUse;
}
