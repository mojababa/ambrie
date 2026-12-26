import { and, asc, desc, eq, inArray, lte, notInArray, sql } from "drizzle-orm";

import {
  categories,
  items,
  projects,
  transactions,
  variants,
} from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { minorUnitDigits } from "@/lib/currencies";
import { isCalendarDate, today } from "@/lib/dates";
import { hasAmount } from "@/lib/restock";
import {
  isFromProject,
  isOther,
  projectTypes,
  type OtherType,
  type StockType,
} from "@/lib/transaction-types";
import { maxQuantity, parseMoney, parseQuantity } from "@/lib/typed-numbers";
import { getWorkspace } from "@/server/accounts/workspaces";
import type { WorkspaceContext, WorkspaceScope } from "@/server/context";
import { isId } from "@/server/inventory/values";
import { refreshLowStock } from "@/server/notifications/notifications";
import {
  err,
  ok,
  refuseFields,
  type FieldErrors,
  type Result,
} from "@/server/result";

/** What the user enters for a variant's stock change. */
type StockChangeInput = {
  /** The change to On hand: bought for a purchase, signed for an adjustment. */
  quantity: string;
  /**
   * For a purchase: what was paid for all of it, in the workspace currency.
   * Blank for no price, which leaves the purchase out of the average cost;
   * 0 means it was free (docs/adr/0004).
   */
  totalPrice?: string;
  /** As `YYYY-MM-DD`. */
  date: string;
  /** Optional; blank for none. */
  note?: string;
  /**
   * The language the numbers were typed in. Its thousands separator before
   * three digits is refused rather than read as a decimal mark (a Serbian
   * "1.500" means 1500, and so does an English "1,500").
   */
  typedIn?: Locale;
};

/**
 * Refusals of a stock change's inputs, keyed by input: `quantity`,
 * `totalPrice` and `date`.
 */
type StockChangeError = "invalid-quantity" | "invalid-price" | "invalid-date";

type VariantError = "variant-not-found" | "variant-archived";

/** Records stock bought for a variant: raises On hand by `quantity`. */
export function recordPurchase(
  ctx: WorkspaceContext,
  input: StockChangeInput & { variantId: string; totalPrice: string },
): Promise<Result<{ id: string }, VariantError, StockChangeError>> {
  return recordStockChange(ctx, "purchase", input);
}

/** One variant of a restock, with its numbers as typed. */
type PurchaseRow = {
  variantId: string;
  quantity: string;
  /** Blank for no price. */
  totalPrice: string;
};

/**
 * Records everything bought on one day: a purchase for each of `rows` that
 * has a quantity (blank or 0 is none), or, when anything is refused, nothing.
 * Every wrong input is refused at once: `date`, and each row's keyed by its
 * variant, `quantity.<variantId>` and `totalPrice.<variantId>`. A variant
 * that takes no new stock, archived or gone, is refused as its quantity.
 */
export async function recordPurchases(
  ctx: WorkspaceContext,
  input: Pick<StockChangeInput, "date" | "typedIn"> & { rows: PurchaseRow[] },
): Promise<
  Result<
    undefined,
    "nothing-to-restock",
    StockChangeError | "variant-unavailable"
  >
> {
  const { typedIn } = input;
  const rows = input.rows.filter((row) => hasAmount(row.quantity, typedIn));
  const { currency } = await getWorkspace(ctx);
  const digits = minorUnitDigits(currency);
  const fieldErrors: FieldErrors<StockChangeError | "variant-unavailable"> = {};
  const purchases = rows.map(({ variantId, ...row }) => {
    const { values, fieldErrors: wrong } = checkStockChange(
      "purchase",
      { ...row, typedIn },
      digits,
    );
    for (const [name, error] of Object.entries(wrong)) {
      fieldErrors[`${name}.${variantId}`] = error;
    }
    return { variantId, ...values };
  });
  const dated = validateDated(input);
  if (!dated) fieldErrors.date = "invalid-date";

  const variantIds = [...new Set(rows.map(({ variantId }) => variantId))];
  const result = await ctx.db.transaction(async (tx) => {
    const found = await lockVariants(
      { db: tx, workspaceId: ctx.workspaceId },
      variantIds,
    );
    for (const id of variantIds) {
      if (found.get(id)?.archived !== false) {
        fieldErrors[`quantity.${id}`] = "variant-unavailable";
      }
    }
    const refused = refuseFields(
      fieldErrors,
      rows.length ? undefined : "nothing-to-restock",
    );
    if (refused) return refused;
    await tx.insert(transactions).values(
      purchases.map((purchase) => ({
        workspaceId: ctx.workspaceId,
        type: "purchase" as const,
        ...purchase,
        ...dated!,
      })),
    );
    return ok();
  });
  if (result.ok) await refreshLowStock(ctx, variantIds);
  return result;
}

/**
 * Records a correction of a variant's count, e.g. after counting the stash:
 * changes On hand by `quantity` (negative for less), with no money involved.
 */
export function recordAdjustment(
  ctx: WorkspaceContext,
  input: Omit<StockChangeInput, "totalPrice"> & { variantId: string },
): Promise<Result<{ id: string }, VariantError, StockChangeError>> {
  return recordStockChange(ctx, "adjustment", input);
}

/**
 * Records what was counted of a variant, e.g. after counting the stash: an
 * adjustment by the difference from On hand, so On hand becomes `counted`.
 * Refused when nothing would change. Wrong inputs are keyed `counted` and
 * `date`.
 */
export async function recordCount(
  ctx: WorkspaceContext,
  input: Omit<StockChangeInput, "quantity" | "totalPrice"> & {
    variantId: string;
    counted: string;
  },
): Promise<
  Result<
    { id: string },
    VariantError | "count-unchanged",
    "invalid-count" | "invalid-date"
  >
> {
  const fieldErrors: FieldErrors<"invalid-count" | "invalid-date"> = {};
  const counted = parseQuantity(input.counted, input.typedIn);
  if (!counted || Number(counted) < 0) fieldErrors.counted = "invalid-count";
  const dated = validateDated(input);
  if (!dated) fieldErrors.date = "invalid-date";
  const refused = refuseFields(fieldErrors);
  if (refused) return refused;

  const result = await ctx.db.transaction(async (tx) => {
    const scope = { db: tx, workspaceId: ctx.workspaceId };
    // Counts of the same variant take turns, so a form sent twice records
    // the difference once. Locked before findActiveVariant shares the row.
    if (isId(input.variantId)) {
      await tx
        .select({ id: variants.id })
        .from(variants)
        .where(theVariant(scope, input.variantId))
        .for("update");
    }
    const variant = await findActiveVariant(scope, input.variantId);
    if (!variant.ok) return variant;
    // Against what was on hand on the count's date, so a purchase dated
    // after it stays on top. In numeric, so it is exact to the decimal.
    const [{ difference }] = await tx
      .select({
        difference: sql<string>`${counted}::numeric - coalesce(sum(${transactions.quantity}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.workspaceId, ctx.workspaceId),
          eq(transactions.variantId, variant.value.id),
          lte(transactions.date, dated!.date),
        ),
      );
    if (Number(difference) === 0) return err("count-unchanged");
    if (Math.abs(Number(difference)) >= maxQuantity) {
      return refuseFields({ counted: "invalid-count" })!;
    }

    const [transaction] = await tx
      .insert(transactions)
      .values({
        workspaceId: ctx.workspaceId,
        type: "adjustment",
        variantId: variant.value.id,
        quantity: difference,
        ...dated!,
      })
      .returning({ id: transactions.id });
    return ok({ id: transaction.id });
  });
  if (result.ok) await refreshLowStock(ctx, [input.variantId]);
  return result;
}

/** What the user enters of a variant they have some of as they add it. */
export type StartingStockInput = {
  /** Blank or 0 for none. */
  quantity?: string;
  /** What was paid for it if it was just bought; blank for no price. */
  totalPrice?: string;
  /**
   * The user's day, as `YYYY-MM-DD`: their browser's, which may not be the
   * server's. Left out, the server's.
   */
  date?: string;
  typedIn?: Locale;
};

/** The transaction that records a variant's starting stock; null for none. */
type StartingStock = {
  type: StockType;
  quantity: string;
  amount: number | null;
  date: string;
} | null;

/**
 * The starting stock entered, checked, for `recordStartingStock`. With a
 * price it was bought: a purchase, where 0 counts as a price. Without one
 * nothing was: an adjustment (docs/adr/0004). A price needs a quantity.
 */
export async function validateStartingStock(
  ctx: WorkspaceContext,
  input: StartingStockInput,
): Promise<
  Result<
    StartingStock,
    "invalid-date",
    "invalid-starting-quantity" | "price-without-quantity" | "invalid-price"
  >
> {
  const fieldErrors: FieldErrors<
    "invalid-starting-quantity" | "price-without-quantity" | "invalid-price"
  > = {};
  const quantity = parseQuantity(input.quantity?.trim() || "0", input.typedIn);
  const priced = Boolean(input.totalPrice?.trim());
  if (!quantity || Number(quantity) < 0) {
    fieldErrors.quantity = "invalid-starting-quantity";
  } else if (priced && Number(quantity) === 0) {
    fieldErrors.quantity = "price-without-quantity";
  }
  const amount = priced
    ? await parsePrice(ctx, input.totalPrice!, input.typedIn)
    : null;
  if (amount === undefined) fieldErrors.totalPrice = "invalid-price";
  // No input of the form: only a hand-made one sends a wrong date.
  const date = input.date?.trim() || today();
  const refused = refuseFields(
    fieldErrors,
    isCalendarDate(date) ? undefined : "invalid-date",
  );
  if (refused) return refused;
  if (Number(quantity) === 0) return ok(null);
  return ok({
    type: priced ? "purchase" : "adjustment",
    quantity: quantity!,
    amount: amount!,
    date,
  });
}

/**
 * Records the starting stock of a variant just added, in the transaction
 * that adds it.
 */
export async function recordStartingStock(
  scope: WorkspaceScope,
  variantId: string,
  stock: StartingStock,
): Promise<void> {
  if (!stock) return;
  await scope.db
    .insert(transactions)
    .values({ workspaceId: scope.workspaceId, variantId, ...stock });
}

/** The price typed, in minor units of the workspace currency. */
async function parsePrice(
  ctx: WorkspaceContext,
  price: string,
  typedIn?: Locale,
): Promise<number | undefined> {
  const { currency } = await getWorkspace(ctx);
  return parseMoney(price, minorUnitDigits(currency), typedIn);
}

/** What the user enters for money paid or received for anything but stock. */
type OtherInput = Pick<StockChangeInput, "date" | "note" | "typedIn"> & {
  /** Above 0, in the workspace currency. */
  amount: string;
};

/**
 * Refusals of an other expense or income's inputs, keyed by input: `amount`
 * and `date`.
 */
type OtherInputError = "invalid-amount" | "invalid-date";

/** Records money paid for anything but stock, e.g. shipping or a market fee. */
export function recordOtherExpense(
  ctx: WorkspaceContext,
  input: OtherInput,
): Promise<Result<{ id: string }, never, OtherInputError>> {
  return recordOther(ctx, "other_expense", input);
}

/** Records money received for anything but a sale, e.g. a tip. */
export function recordOtherIncome(
  ctx: WorkspaceContext,
  input: OtherInput,
): Promise<Result<{ id: string }, never, OtherInputError>> {
  return recordOther(ctx, "other_income", input);
}

async function recordOther(
  ctx: WorkspaceContext,
  type: OtherType,
  input: OtherInput,
): Promise<Result<{ id: string }, never, OtherInputError>> {
  const values = await validateOther(ctx, input);
  if (!values.ok) return values;
  const [transaction] = await ctx.db
    .insert(transactions)
    .values({ workspaceId: ctx.workspaceId, type, ...values.value })
    .returning({ id: transactions.id });
  return ok({ id: transaction.id });
}

/**
 * The columns an other expense or income stores, checked: every wrong
 * input is refused at once.
 */
async function validateOther(
  ctx: WorkspaceContext,
  input: OtherInput,
): Promise<
  Result<
    { amount: number; date: string; note: string | null },
    never,
    OtherInputError
  >
> {
  const fieldErrors: FieldErrors<OtherInputError> = {};
  const { currency } = await getWorkspace(ctx);
  const amount = parseMoney(
    input.amount,
    minorUnitDigits(currency),
    input.typedIn,
  );
  if (!amount) fieldErrors.amount = "invalid-amount";
  const dated = validateDated(input);
  if (!dated) fieldErrors.date = "invalid-date";
  const refused = refuseFields(fieldErrors);
  if (refused) return refused;
  return ok({ amount: amount!, ...dated! });
}

async function recordStockChange(
  ctx: WorkspaceContext,
  type: StockType,
  input: StockChangeInput & { variantId: string },
): Promise<Result<{ id: string }, VariantError, StockChangeError>> {
  const change = await validateStockChange(ctx, type, input);
  if (!change.ok) return change;

  const result = await ctx.db.transaction(async (tx) => {
    const scope = { db: tx, workspaceId: ctx.workspaceId };
    const variant = await findActiveVariant(scope, input.variantId);
    if (!variant.ok) return variant;
    const [transaction] = await tx
      .insert(transactions)
      .values({
        workspaceId: ctx.workspaceId,
        type,
        variantId: variant.value.id,
        ...change.value,
      })
      .returning({ id: transactions.id });
    return ok({ id: transaction.id });
  });
  if (result.ok) await refreshLowStock(ctx, [input.variantId]);
  return result;
}

/** A correction of a transaction: the fields its type takes. */
type TransactionEdit = Pick<StockChangeInput, "date" | "note" | "typedIn"> & {
  id: string;
  /** For a purchase or an adjustment. */
  quantity?: string;
  /** For a purchase; blank for no price, clearing the one it had. */
  totalPrice?: string;
  /** For an other expense or income. */
  amount?: string;
};

/**
 * Corrects a transaction's date and note, and its quantity and price (stock
 * changes) or amount (other expenses and income). On hand, the unit cost
 * and low-stock alerts follow, as they are derived from transactions.
 * Refused for one a project recorded (`isFromProject`): moving the project
 * changes that.
 */
export async function updateTransaction(
  ctx: WorkspaceContext,
  input: TransactionEdit,
): Promise<
  Result<
    undefined,
    "not-found" | "from-project",
    OtherInputError | StockChangeError
  >
> {
  if (!isId(input.id)) return err("not-found");
  const [transaction] = await ctx.db
    .select({ type: transactions.type })
    .from(transactions)
    .where(theTransaction(ctx, input.id));
  if (!transaction) return err("not-found");
  if (isFromProject(transaction.type)) return err("from-project");
  const change = isOther(transaction.type)
    ? await validateOther(ctx, { ...input, amount: input.amount ?? "" })
    : await validateStockChange(ctx, transaction.type, {
        ...input,
        quantity: input.quantity ?? "",
      });
  if (!change.ok) return change;

  // A transaction keeps its type, so filtering on it again keeps the change
  // valid for it even if it were replaced in the meantime.
  const [updated] = await ctx.db
    .update(transactions)
    .set(change.value)
    .where(
      and(
        theTransaction(ctx, input.id),
        eq(transactions.type, transaction.type),
      ),
    )
    .returning({ variantId: transactions.variantId });
  if (!updated) return err("not-found");
  await refreshLowStock(ctx, updated.variantId ? [updated.variantId] : []);
  return ok();
}

/**
 * Deletes a transaction recorded by mistake. On hand, the unit cost and
 * low-stock alerts follow, as they are derived from transactions. Refused
 * for one a project recorded (`isFromProject`): moving the project deletes
 * that.
 */
export async function deleteTransaction(
  ctx: WorkspaceContext,
  id: string,
): Promise<Result<undefined, "not-found" | "from-project">> {
  if (!isId(id)) return err("not-found");
  const [deleted] = await ctx.db
    .delete(transactions)
    .where(
      and(
        theTransaction(ctx, id),
        notInArray(transactions.type, [...projectTypes]),
      ),
    )
    .returning({ variantId: transactions.variantId });
  if (!deleted) {
    const [kept] = await ctx.db
      .select({ id: transactions.id })
      .from(transactions)
      .where(theTransaction(ctx, id));
    return err(kept ? "from-project" : "not-found");
  }
  await refreshLowStock(ctx, deleted.variantId ? [deleted.variantId] : []);
  return ok();
}

/** The condition picking one of the workspace's transactions. */
function theTransaction(ctx: WorkspaceContext, id: string) {
  return and(
    eq(transactions.id, id),
    eq(transactions.workspaceId, ctx.workspaceId),
  );
}

/**
 * The columns a stock change of `type` stores, checked: every wrong input
 * is refused at once.
 */
async function validateStockChange(
  ctx: WorkspaceContext,
  type: StockType,
  input: StockChangeInput,
): Promise<
  Result<
    {
      quantity: string;
      amount: number | null;
      date: string;
      note: string | null;
    },
    never,
    StockChangeError
  >
> {
  const { currency } = await getWorkspace(ctx);
  const { values, fieldErrors: wrong } = checkStockChange(
    type,
    input,
    minorUnitDigits(currency),
  );
  const fieldErrors: FieldErrors<StockChangeError> = { ...wrong };
  const dated = validateDated(input);
  if (!dated) fieldErrors.date = "invalid-date";
  const refused = refuseFields(fieldErrors);
  if (refused) return refused;
  return ok({ ...values, ...dated! });
}

/**
 * The quantity and price of a stock change of `type`, read, with why each
 * wrong one is refused: the values are only good without any. Prices take
 * `digits` decimals.
 */
function checkStockChange(
  type: StockType,
  input: Pick<StockChangeInput, "quantity" | "totalPrice" | "typedIn">,
  digits: number,
): {
  values: { quantity: string; amount: number | null };
  fieldErrors: FieldErrors<"invalid-quantity" | "invalid-price">;
} {
  const fieldErrors: FieldErrors<"invalid-quantity" | "invalid-price"> = {};
  const quantity = parseQuantity(input.quantity, input.typedIn);
  // A purchase adds stock; an adjustment changes it either way.
  const valid =
    type === "purchase" ? Number(quantity) > 0 : Number(quantity) !== 0;
  if (!quantity || !valid) fieldErrors.quantity = "invalid-quantity";

  let amount: number | null = null;
  // Left out, unlike blank, it is refused: an edit mustn't clear it unasked.
  if (type === "purchase" && input.totalPrice?.trim() !== "") {
    const paid = parseMoney(input.totalPrice ?? "", digits, input.typedIn);
    if (paid === undefined) fieldErrors.totalPrice = "invalid-price";
    else amount = paid;
  }
  return { values: { quantity: quantity!, amount }, fieldErrors };
}

/**
 * The date and note every transaction records, checked: undefined when the
 * date isn't one.
 */
function validateDated(
  input: Pick<StockChangeInput, "date" | "note">,
): { date: string; note: string | null } | undefined {
  const date = input.date.trim();
  if (!isCalendarDate(date)) return undefined;
  return { date, note: input.note?.trim() || null };
}

/** A change to a variant's stock. */
export type Transaction = {
  id: string;
  /** A sale changes no stock, so never shows here. */
  type: StockType | "consumption";
  /** The change to On hand, in the item's unit: negative for less stock. */
  quantity: number;
  /**
   * What was paid (a purchase) or what the stock used cost (a
   * consumption), in minor units of the workspace currency. Null for an
   * adjustment, and for a purchase without a price.
   */
  amount: number | null;
  /** As `YYYY-MM-DD`. */
  date: string;
  note: string | null;
  /** The project that recorded it, while it exists; null for none. */
  project: { id: string; name: string } | null;
};

/** The variant's transactions, latest date first: where its stock went. */
export async function listVariantTransactions(
  ctx: WorkspaceContext,
  variantId: string,
): Promise<Transaction[]> {
  if (!isId(variantId)) return [];
  const rows = await ctx.db
    .select({
      id: transactions.id,
      type: transactions.type,
      quantity: transactions.quantity,
      amount: transactions.amount,
      date: transactions.date,
      note: transactions.note,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(transactions)
    .leftJoin(projects, eq(projects.id, transactions.projectId))
    .where(
      and(
        eq(transactions.workspaceId, ctx.workspaceId),
        eq(transactions.variantId, variantId),
      ),
    )
    .orderBy(
      desc(transactions.date),
      desc(transactions.createdAt),
      desc(transactions.id),
    );
  return rows.map(({ projectId, projectName, ...row }) => ({
    ...row,
    // Only stock changes refer to a variant (the table's checks).
    type: row.type as StockType | "consumption",
    quantity: Number(row.quantity),
    project: projectId === null ? null : { id: projectId, name: projectName! },
  }));
}

/**
 * One of the workspace's variants that takes new transactions, locked as
 * `lockVariants` does.
 */
async function findActiveVariant(
  scope: WorkspaceScope,
  id: string,
): Promise<Result<{ id: string }, VariantError>> {
  const variant = (await lockVariants(scope, [id])).get(id);
  if (!variant) return err("variant-not-found");
  return variant.archived ? err("variant-archived") : ok({ id });
}

/**
 * Those of `ids` that are the workspace's variants, by id. One is archived,
 * and takes no new transactions, when it, its item or its category is (as
 * `takesNewStock` shows it). Their rows stay locked against archiving and
 * deleting until the scope's transaction ends, so the transactions recorded
 * next can't miss either.
 */
async function lockVariants(
  scope: WorkspaceScope,
  ids: string[],
): Promise<Map<string, { archived: boolean }>> {
  const known = ids.filter(isId);
  if (!known.length) return new Map();
  const rows = await scope.db
    .select({
      id: variants.id,
      archivedAt: variants.archivedAt,
      itemArchivedAt: items.archivedAt,
      categoryArchivedAt: categories.archivedAt,
    })
    .from(variants)
    .innerJoin(items, eq(items.id, variants.itemId))
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .where(
      and(
        inArray(variants.id, known),
        eq(variants.workspaceId, scope.workspaceId),
      ),
    )
    .orderBy(asc(variants.id))
    .for("share");
  return new Map(
    rows.map((row) => [
      row.id,
      {
        archived: Boolean(
          row.archivedAt || row.itemArchivedAt || row.categoryArchivedAt,
        ),
      },
    ]),
  );
}

/** The condition picking one of the workspace's variants. */
function theVariant(scope: { workspaceId: string }, id: string) {
  return and(eq(variants.id, id), eq(variants.workspaceId, scope.workspaceId));
}
