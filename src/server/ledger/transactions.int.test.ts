import { describe, expect } from "vitest";

import { createWorkspace, test } from "@tests/integration/fixtures";
import { createItem } from "@tests/integration/inventory";
import type { StorageContext } from "@/server/files/files";
import { createCategory } from "@/server/inventory/categories";
import { archiveItem, getItem } from "@/server/inventory/items";
import { archiveVariant, deleteVariant } from "@/server/inventory/variants";

import {
  deleteTransaction,
  listVariantTransactions,
  recordAdjustment,
  recordCount,
  recordPurchase,
  updateTransaction,
} from "./transactions";

/**
 * A yarn counted in skeins, without variations: its only variant's id. Its
 * grams per skein aren't known unless given.
 */
async function yarn(ctx: StorageContext, gramsPerSkein?: string) {
  const category = await createCategory(ctx, { name: "Yarn", fields: [] });
  if (!category.ok) throw new Error(category.error);
  const item = await createItem(ctx, {
    categoryId: category.value.id,
    name: "Cotton Gold",
    color: "#ffffff",
    unit: "skein",
    gramsPerSkein,
  });
  if (!item.ok) throw new Error(item.error);
  return { itemId: item.value.id, variantId: item.value.variantId };
}

/** The variant's stock as the item page shows it. */
async function stock(ctx: StorageContext, yarnIds: { itemId: string }) {
  const item = await getItem(ctx, yarnIds.itemId);
  const [variant] = item!.variants;
  return { onHand: variant.onHand, averageUnitCost: variant.averageUnitCost };
}

/** Records a purchase dated 2 November 2026 that must go through. */
async function purchase(
  ctx: StorageContext,
  variantId: string,
  quantity: string,
  totalPrice: string,
) {
  const result = await recordPurchase(ctx, {
    variantId,
    quantity,
    totalPrice,
    date: "2026-11-02",
  });
  if (!result.ok) throw new Error(result.error);
  return result.value.id;
}

describe("recordPurchase", () => {
  test("adds the bought quantity to On hand", async ({ ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "3",
      totalPrice: "9.60",
      date: "2026-11-02",
    });

    expect(result.ok).toBe(true);
    expect(await stock(ctx, ids)).toEqual({ onHand: 3, averageUnitCost: 320 });
  });

  test("averages the unit cost over all purchases, weighted by quantity", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    await purchase(ctx, ids.variantId, "2", "5.00");
    await purchase(ctx, ids.variantId, "3", "10.00");

    // 15.00 paid for 5 skeins: 3.00 each, in cents.
    expect(await stock(ctx, ids)).toEqual({ onHand: 5, averageUnitCost: 300 });
  });

  test("counts decimal quantities exactly", async ({ ctx }) => {
    const ids = await yarn(ctx);

    await purchase(ctx, ids.variantId, "0.5", "1.00");
    await purchase(ctx, ids.variantId, "1,25", "5.00");

    // 6.00 for 1.75 skeins: 3.4285… each, in cents.
    const { onHand, averageUnitCost } = await stock(ctx, ids);
    expect(onHand).toBe(1.75);
    expect(averageUnitCost).toBeCloseTo(342.857, 3);
  });

  test.for([
    ["zero", "0"],
    ["a negative quantity", "-2"],
    ["more than three decimals", "0.0005"],
    ["no number", "a few"],
  ])("refuses %s as the quantity", async ([, quantity], { ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity,
      totalPrice: "3.00",
      date: "2026-11-02",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { quantity: "invalid-quantity" },
    });
  });

  test("records the price in the workspace currency's minor units", async () => {
    const yen = await createWorkspace({ currency: "JPY" });
    const ids = await yarn(yen);

    await purchase(yen, ids.variantId, "3", "1500");

    expect(await stock(yen, ids)).toEqual({ onHand: 3, averageUnitCost: 500 });
  });

  test("takes a price written with a decimal comma", async ({ ctx }) => {
    const ids = await yarn(ctx);

    await purchase(ctx, ids.variantId, "2", "7,50");

    expect(await stock(ctx, ids)).toEqual({ onHand: 2, averageUnitCost: 375 });
  });

  test.each([
    ["more decimals than the currency has", "EUR", "1.005"],
    ["fractions of a currency without them", "JPY", "12.5"],
    ["a negative price", "EUR", "-3"],
    ["no number", "EUR", "cheap"],
  ])("refuses a price with %s", async (_case, currency, totalPrice) => {
    const workspace = await createWorkspace({ currency: currency as "EUR" });
    const ids = await yarn(workspace);

    const result = await recordPurchase(workspace, {
      variantId: ids.variantId,
      quantity: "1",
      totalPrice,
      date: "2026-11-02",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { totalPrice: "invalid-price" },
    });
    expect(await stock(workspace, ids)).toEqual({
      onHand: 0,
      averageUnitCost: null,
    });
  });

  test("takes a purchase without a price: the stock counts, its cost stays unknown", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    await purchase(ctx, ids.variantId, "3", " ");

    expect(await stock(ctx, ids)).toEqual({ onHand: 3, averageUnitCost: null });
    expect(await listVariantTransactions(ctx, ids.variantId)).toEqual([
      expect.objectContaining({ type: "purchase", quantity: 3, amount: null }),
    ]);
  });

  test("averages the unit cost over the priced purchases only", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    await purchase(ctx, ids.variantId, "2", "5.00");
    await purchase(ctx, ids.variantId, "4", "");
    await purchase(ctx, ids.variantId, "3", "10.00");

    // 15.00 paid for 5 of the 9 skeins: 3.00 each, in cents.
    expect(await stock(ctx, ids)).toEqual({ onHand: 9, averageUnitCost: 300 });
  });

  test("counts a price of 0 as free stock, which lowers the average", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    await purchase(ctx, ids.variantId, "2", "6.00");
    await purchase(ctx, ids.variantId, "1", "0");

    expect(await stock(ctx, ids)).toEqual({ onHand: 3, averageUnitCost: 200 });
  });

  test.for([
    ["not a date", "soon"],
    ["a day that doesn't exist", "2026-02-30"],
    ["nothing", ""],
  ])("refuses %s as the date", async ([, date], { ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "1",
      totalPrice: "3.00",
      date,
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { date: "invalid-date" },
    });
  });

  test("refuses every wrong input at once, keyed by input", async ({ ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "a few",
      totalPrice: "cheap",
      date: "soon",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        quantity: "invalid-quantity",
        totalPrice: "invalid-price",
        date: "invalid-date",
      },
    });
  });

  test("refuses another workspace's variant", async ({ ctx }) => {
    const theirs = await yarn(await createWorkspace());

    const result = await recordPurchase(ctx, {
      variantId: theirs.variantId,
      quantity: "1",
      totalPrice: "3.00",
      date: "2026-11-02",
    });

    expect(result).toEqual({ ok: false, error: "variant-not-found" });
  });

  test("refuses a variant whose item is archived", async ({ ctx }) => {
    const ids = await yarn(ctx);
    await archiveItem(ctx, ids.itemId);

    const result = await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "1",
      totalPrice: "3.00",
      date: "2026-11-02",
    });

    expect(result).toEqual({ ok: false, error: "variant-archived" });
  });

  test("leaves the unit cost unknown before the first purchase", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    expect(await stock(ctx, ids)).toEqual({ onHand: 0, averageUnitCost: null });
  });
});

describe("recordAdjustment", () => {
  test("corrects On hand up or down without changing the unit cost", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "4", "12.00");

    const down = await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "-1,5",
      date: "2026-11-20",
      note: "Counted the drawer",
    });
    const up = await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "0.25",
      date: "2026-11-21",
    });

    expect(down.ok && up.ok).toBe(true);
    expect(await stock(ctx, ids)).toEqual({
      onHand: 2.75,
      averageUnitCost: 300,
    });
  });

  test("refuses a change of zero", async ({ ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "0.000",
      date: "2026-11-20",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { quantity: "invalid-quantity" },
    });
  });

  test("refuses another workspace's variant", async ({ ctx }) => {
    const theirs = await yarn(await createWorkspace());

    const result = await recordAdjustment(ctx, {
      variantId: theirs.variantId,
      quantity: "1",
      date: "2026-11-20",
    });

    expect(result).toEqual({ ok: false, error: "variant-not-found" });
  });
});

describe("listVariantTransactions", () => {
  test("lists the variant's transactions, latest date first", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "2",
      totalPrice: "6.40",
      date: "2026-10-05",
      note: " Market stall ",
    });
    await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "-0.5",
      date: "2026-11-20",
    });
    await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "1",
      totalPrice: "3.50",
      date: "2026-11-01",
    });

    const history = await listVariantTransactions(ctx, ids.variantId);

    expect(history).toEqual([
      {
        id: expect.any(String),
        type: "adjustment",
        quantity: -0.5,
        amount: null,
        date: "2026-11-20",
        note: null,
        project: null,
      },
      {
        id: expect.any(String),
        type: "purchase",
        quantity: 1,
        amount: 350,
        date: "2026-11-01",
        note: null,
        project: null,
      },
      {
        id: expect.any(String),
        type: "purchase",
        quantity: 2,
        amount: 640,
        date: "2026-10-05",
        note: "Market stall",
        project: null,
      },
    ]);
  });

  test("lists nothing for another workspace's variant", async ({ ctx }) => {
    const theirWorkspace = await createWorkspace();
    const theirs = await yarn(theirWorkspace);
    await purchase(theirWorkspace, theirs.variantId, "1", "3.00");

    expect(await listVariantTransactions(ctx, theirs.variantId)).toEqual([]);
  });
});

describe("updateTransaction", () => {
  test("recalculates On hand and the unit cost after a purchase is corrected", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    const first = await purchase(ctx, ids.variantId, "2", "5.00");
    await purchase(ctx, ids.variantId, "3", "10.00");

    const result = await updateTransaction(ctx, {
      id: first,
      quantity: "4",
      totalPrice: "6.00",
      date: "2026-10-30",
      note: "Two bags, not one",
    });

    expect(result).toEqual({ ok: true, value: undefined });
    // 16.00 for 7 skeins: 2.2857… each, in cents.
    const { onHand, averageUnitCost } = await stock(ctx, ids);
    expect(onHand).toBe(7);
    expect(averageUnitCost).toBeCloseTo(228.571, 3);
    const history = await listVariantTransactions(ctx, ids.variantId);
    expect(history.find((entry) => entry.id === first)).toEqual({
      id: first,
      type: "purchase",
      quantity: 4,
      amount: 600,
      date: "2026-10-30",
      note: "Two bags, not one",
      project: null,
    });
  });

  test("recalculates On hand after an adjustment is corrected", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "5", "15.00");
    const adjustment = await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "-1",
      date: "2026-11-20",
    });
    if (!adjustment.ok) throw new Error(adjustment.error);

    await updateTransaction(ctx, {
      id: adjustment.value.id,
      quantity: "-2.5",
      date: "2026-11-20",
    });

    expect(await stock(ctx, ids)).toEqual({
      onHand: 2.5,
      averageUnitCost: 300,
    });
  });

  test("adds a price to a purchase without one, or clears it, and the average follows", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "2", "5.00");
    const id = await purchase(ctx, ids.variantId, "3", "");
    const edit = { id, quantity: "3", date: "2026-11-02" };

    const added = await updateTransaction(ctx, { ...edit, totalPrice: "10" });

    expect(added.ok).toBe(true);
    expect(await stock(ctx, ids)).toEqual({ onHand: 5, averageUnitCost: 300 });

    const cleared = await updateTransaction(ctx, { ...edit, totalPrice: "" });

    expect(cleared.ok).toBe(true);
    expect(await stock(ctx, ids)).toEqual({ onHand: 5, averageUnitCost: 250 });
  });

  test("refuses a purchase's edit that leaves the price out, rather than clear it", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    const id = await purchase(ctx, ids.variantId, "2", "5.00");

    const result = await updateTransaction(ctx, {
      id,
      quantity: "2",
      date: "2026-11-02",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { totalPrice: "invalid-price" },
    });
    expect(await stock(ctx, ids)).toEqual({ onHand: 2, averageUnitCost: 250 });
  });

  test("checks the new values as when recording", async ({ ctx }) => {
    const ids = await yarn(ctx);
    const id = await purchase(ctx, ids.variantId, "2", "5.00");
    const edit = { id, quantity: "2", totalPrice: "5.00", date: "2026-11-02" };

    expect(await updateTransaction(ctx, { ...edit, quantity: "0" })).toEqual({
      ok: false,
      fieldErrors: { quantity: "invalid-quantity" },
    });
    expect(
      await updateTransaction(ctx, { ...edit, totalPrice: "5.001" }),
    ).toEqual({ ok: false, fieldErrors: { totalPrice: "invalid-price" } });
    expect(await updateTransaction(ctx, { ...edit, date: "02.11." })).toEqual({
      ok: false,
      fieldErrors: { date: "invalid-date" },
    });
    expect(await stock(ctx, ids)).toEqual({ onHand: 2, averageUnitCost: 250 });
  });

  test("refuses another workspace's transaction", async ({ ctx }) => {
    const theirWorkspace = await createWorkspace();
    const theirs = await yarn(theirWorkspace);
    const id = await purchase(theirWorkspace, theirs.variantId, "1", "3.00");

    const result = await updateTransaction(ctx, {
      id,
      quantity: "9",
      totalPrice: "0",
      date: "2026-11-02",
    });

    expect(result).toEqual({ ok: false, error: "not-found" });
    expect(await stock(theirWorkspace, theirs)).toEqual({
      onHand: 1,
      averageUnitCost: 300,
    });
  });
});

describe("deleteTransaction", () => {
  test("recalculates On hand and the unit cost without it", async ({ ctx }) => {
    const ids = await yarn(ctx);
    const first = await purchase(ctx, ids.variantId, "2", "5.00");
    await purchase(ctx, ids.variantId, "3", "10.50");

    const result = await deleteTransaction(ctx, first);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await stock(ctx, ids)).toEqual({ onHand: 3, averageUnitCost: 350 });
    expect(await listVariantTransactions(ctx, ids.variantId)).toHaveLength(1);
  });

  test("leaves the unit cost unknown once no purchase is left", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    const only = await purchase(ctx, ids.variantId, "2", "5.00");
    await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "1",
      date: "2026-11-20",
    });

    await deleteTransaction(ctx, only);

    expect(await stock(ctx, ids)).toEqual({ onHand: 1, averageUnitCost: null });
  });

  test("refuses another workspace's transaction", async ({ ctx }) => {
    const theirWorkspace = await createWorkspace();
    const theirs = await yarn(theirWorkspace);
    const id = await purchase(theirWorkspace, theirs.variantId, "1", "3.00");

    expect(await deleteTransaction(ctx, id)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await stock(theirWorkspace, theirs)).toEqual({
      onHand: 1,
      averageUnitCost: 300,
    });
  });
});

describe("a variant with transactions", () => {
  test("can only be archived, not deleted", async ({ ctx }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "1", "3.00");

    const withItem = { withItem: true };
    expect(await deleteVariant(ctx, ids.variantId, withItem)).toEqual({
      ok: false,
      error: "in-history",
    });
    expect(await archiveVariant(ctx, ids.variantId, withItem)).toEqual({
      ok: true,
      value: undefined,
    });
  });

  test("can be deleted once its transactions are", async ({ ctx }) => {
    const ids = await yarn(ctx);
    const id = await purchase(ctx, ids.variantId, "1", "3.00");
    await deleteTransaction(ctx, id);

    expect(await deleteVariant(ctx, ids.variantId, { withItem: true })).toEqual(
      {
        ok: true,
        value: undefined,
      },
    );
  });
});

describe("an archived variant's history", () => {
  test("can still be corrected and deleted", async ({ ctx }) => {
    const ids = await yarn(ctx);
    const first = await purchase(ctx, ids.variantId, "2", "5.00");
    const second = await purchase(ctx, ids.variantId, "1", "3.00");
    await archiveItem(ctx, ids.itemId);

    const updated = await updateTransaction(ctx, {
      id: first,
      quantity: "2",
      totalPrice: "6.00",
      date: "2026-11-02",
    });
    const deleted = await deleteTransaction(ctx, second);

    expect(updated.ok && deleted.ok).toBe(true);
    expect(await stock(ctx, ids)).toEqual({ onHand: 2, averageUnitCost: 300 });
  });
});

describe("recordCount", () => {
  test("records the difference from On hand as an adjustment", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "5", "15.00");

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "3,5",
      date: "2026-11-20",
      note: "Counted the drawer",
    });

    expect(result.ok).toBe(true);
    expect(await stock(ctx, ids)).toEqual({
      onHand: 3.5,
      averageUnitCost: 300,
    });
    const [latest] = await listVariantTransactions(ctx, ids.variantId);
    expect(latest).toEqual({
      id: expect.any(String),
      type: "adjustment",
      quantity: -1.5,
      amount: null,
      date: "2026-11-20",
      note: "Counted the drawer",
      project: null,
    });
  });

  test("adds stock when more was counted, exactly to the decimal", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "0.1", "1.00");
    await purchase(ctx, ids.variantId, "0.2", "1.00");

    await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "0.7",
      date: "2026-11-20",
    });

    expect((await stock(ctx, ids)).onHand).toBe(0.7);
    const [latest] = await listVariantTransactions(ctx, ids.variantId);
    expect(latest.quantity).toBe(0.4);
  });

  test("refuses a count that matches On hand", async ({ ctx }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "2", "6.00");

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "2.000",
      date: "2026-11-20",
    });

    expect(result).toEqual({ ok: false, error: "count-unchanged" });
    expect(await listVariantTransactions(ctx, ids.variantId)).toHaveLength(1);
  });

  test("refuses a wrong count and date at once", async ({ ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "some",
      date: "",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { counted: "invalid-count", date: "invalid-date" },
    });
  });

  test.for([
    ["a negative count", "-1"],
    ["no number", "some"],
  ])("refuses %s", async ([, counted], { ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted,
      date: "2026-11-20",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { counted: "invalid-count" },
    });
  });

  test("counts against what was on hand on the count's date", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "5",
      totalPrice: "15.00",
      date: "2026-11-01",
    });
    await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "3",
      totalPrice: "9.00",
      date: "2026-11-15",
    });

    // Counted 4 on 10 November, before the second purchase arrived.
    await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "4",
      date: "2026-11-10",
    });

    expect((await stock(ctx, ids)).onHand).toBe(7);
  });

  test("refuses a count too far from On hand to record", async ({ ctx }) => {
    const ids = await yarn(ctx);
    await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "-5",
      date: "2026-11-01",
    });

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "99999999999",
      date: "2026-11-20",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { counted: "invalid-count" },
    });
  });

  test("records a count of nothing left", async ({ ctx }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "2", "6.00");

    await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "0",
      date: "2026-11-20",
    });

    expect(await stock(ctx, ids)).toEqual({ onHand: 0, averageUnitCost: 300 });
  });

  test("refuses another workspace's variant", async ({ ctx }) => {
    const theirWorkspace = await createWorkspace();
    const theirs = await yarn(theirWorkspace);
    await purchase(theirWorkspace, theirs.variantId, "2", "6.00");

    const result = await recordCount(ctx, {
      variantId: theirs.variantId,
      counted: "1",
      date: "2026-11-20",
    });

    expect(result).toEqual({ ok: false, error: "variant-not-found" });
    expect((await stock(theirWorkspace, theirs)).onHand).toBe(2);
  });
});

describe("part skeins in grams", () => {
  const date = "2026-11-20";

  test("a count takes full skeins and the grams of a part one", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx, "100");
    await purchase(ctx, ids.variantId, "3", "9.00");

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "1",
      countedGrams: "64",
      date,
    });

    expect(result.ok).toBe(true);
    expect((await stock(ctx, ids)).onHand).toBe(1.64);
    const [latest] = await listVariantTransactions(ctx, ids.variantId);
    expect(latest.quantity).toBe(-1.36);
  });

  test.for([
    ["only grams", { counted: "", countedGrams: "25" }, 0.5],
    ["more grams than one skein", { counted: "1", countedGrams: "125" }, 3.5],
    ["only skeins", { counted: "2", countedGrams: "" }, 2],
    ["part grams", { counted: "0", countedGrams: "12,5" }, 0.25],
  ] as const)("a count may be %s", async ([, typed, onHand], { ctx }) => {
    const ids = await yarn(ctx, "50");

    await recordCount(ctx, { variantId: ids.variantId, ...typed, date });

    expect((await stock(ctx, ids)).onHand).toBe(onHand);
  });

  test("counting what is shown records no rounding difference", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx, "50");
    // 66.65 g: shown as 1 skein + 17 g, which are 1.34 skeins.
    await purchase(ctx, ids.variantId, "1.333", "4.00");

    const result = await recordCount(ctx, {
      variantId: ids.variantId,
      counted: "1",
      countedGrams: "17",
      date,
    });

    expect(result).toEqual({ ok: false, error: "count-unchanged" });
    expect((await stock(ctx, ids)).onHand).toBe(1.333);
    expect(await listVariantTransactions(ctx, ids.variantId)).toHaveLength(1);
  });

  test("without grams per skein, a small difference is one", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await purchase(ctx, ids.variantId, "1.999", "4.00");

    await recordCount(ctx, { variantId: ids.variantId, counted: "2", date });

    expect((await stock(ctx, ids)).onHand).toBe(2);
  });

  test("a count of none clears the little that's left", async ({ ctx }) => {
    const ids = await yarn(ctx, "50");
    await purchase(ctx, ids.variantId, "0.004", "4.00");

    await recordCount(ctx, { variantId: ids.variantId, counted: "0", date });

    expect((await stock(ctx, ids)).onHand).toBe(0);
  });

  test("an adjustment adds or removes skeins and grams", async ({ ctx }) => {
    const ids = await yarn(ctx, "50");
    await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "3",
      quantityGrams: "10",
      date,
    });
    expect((await stock(ctx, ids)).onHand).toBe(3.2);

    await recordAdjustment(ctx, {
      variantId: ids.variantId,
      quantity: "-1",
      quantityGrams: "-25",
      date,
    });

    expect((await stock(ctx, ids)).onHand).toBe(1.7);
  });

  test("wrong skeins, grams and date are refused at once", async ({ ctx }) => {
    const { variantId } = await yarn(ctx, "50");

    expect(
      await recordCount(ctx, {
        variantId,
        counted: "some",
        countedGrams: "-5",
        date: "",
      }),
    ).toEqual({
      ok: false,
      fieldErrors: {
        counted: "invalid-count",
        countedGrams: "invalid-skein-grams",
        date: "invalid-date",
      },
    });
    expect(
      await recordAdjustment(ctx, {
        variantId,
        quantity: "",
        quantityGrams: "few",
        date,
      }),
    ).toEqual({
      ok: false,
      fieldErrors: { quantityGrams: "invalid-skein-grams" },
    });
  });

  test("nothing typed is refused, and so is changing nothing", async ({
    ctx,
  }) => {
    const { variantId } = await yarn(ctx, "50");

    expect(
      await recordCount(ctx, {
        variantId,
        counted: "",
        countedGrams: "",
        date,
      }),
    ).toEqual({ ok: false, fieldErrors: { counted: "invalid-count" } });
    expect(
      await recordAdjustment(ctx, {
        variantId,
        quantity: "0",
        quantityGrams: "0",
        date,
      }),
    ).toEqual({ ok: false, fieldErrors: { quantity: "invalid-quantity" } });
  });

  test("an amount too large to store is refused", async ({ ctx }) => {
    const { variantId } = await yarn(ctx, "50");

    expect(
      await recordCount(ctx, {
        variantId,
        counted: "99999999999",
        countedGrams: "50",
        date,
      }),
    ).toEqual({ ok: false, fieldErrors: { counted: "invalid-count" } });
  });

  test("grams are refused once the grams per skein are gone", async ({
    ctx,
  }) => {
    const { variantId } = await yarn(ctx);

    expect(
      await recordCount(ctx, {
        variantId,
        counted: "1",
        countedGrams: "20",
        date,
      }),
    ).toEqual({ ok: false, error: "skein-size-unknown" });
    expect(
      await recordAdjustment(ctx, {
        variantId,
        quantity: "1",
        quantityGrams: "20",
        date,
      }),
    ).toEqual({ ok: false, error: "skein-size-unknown" });
    expect(await listVariantTransactions(ctx, variantId)).toEqual([]);
  });
});

describe("numbers typed with a thousands separator", () => {
  test.for([
    ["sr-Latn", "a price", { totalPrice: "1.500" }],
    ["sr-Latn", "a quantity", { quantity: "1.500" }],
    ["en", "a price", { totalPrice: "1,500" }],
    ["en", "a quantity", { quantity: "1,500" }],
  ] as const)(
    "are refused in %s for %s, not read as decimals",
    async ([typedIn, , typed], { ctx }) => {
      const ids = await yarn(ctx);

      const result = await recordPurchase(ctx, {
        variantId: ids.variantId,
        quantity: "1",
        totalPrice: "3",
        date: "2026-11-02",
        typedIn,
        ...typed,
      });

      expect(result).toEqual({
        ok: false,
        fieldErrors: {
          [Object.keys(typed)[0]]:
            "quantity" in typed ? "invalid-quantity" : "invalid-price",
        },
      });
    },
  );

  test("leave decimals with either mark readable", async ({ ctx }) => {
    const ids = await yarn(ctx);

    await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "1,5",
      totalPrice: "4.50",
      date: "2026-11-02",
      typedIn: "sr-Latn",
    });
    await recordPurchase(ctx, {
      variantId: ids.variantId,
      quantity: "0,125",
      totalPrice: "1,00",
      date: "2026-11-02",
      typedIn: "en",
    });

    expect((await stock(ctx, ids)).onHand).toBe(1.625);
  });
});
