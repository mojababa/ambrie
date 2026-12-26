import { describe, expect } from "vitest";

import { addMember, createWorkspace, test } from "@tests/integration/fixtures";
import { addVariant, createItem } from "@tests/integration/inventory";
import type { WorkspaceContext } from "@/server/context";
import { archiveCategory, createCategory } from "@/server/inventory/categories";
import { archiveItem, getItem } from "@/server/inventory/items";
import { archiveVariant } from "@/server/inventory/variants";
import { listNotifications } from "@/server/notifications/notifications";

import { listVariantTransactions, recordPurchases } from "./transactions";

/** A yarn counted in skeins, in Mint and Rose, alerting at 1 or less. */
async function yarn(ctx: WorkspaceContext) {
  const category = await createCategory(ctx, {
    name: "Yarn",
    fields: [],
    defaultLowStockThreshold: "1",
  });
  if (!category.ok) throw new Error(category.error);
  const item = await createItem(ctx, {
    categoryId: category.value.id,
    name: "Cotton Gold",
    variantName: "Mint",
    color: "#6fd3a0",
    unit: "skein",
  });
  if (!item.ok) throw new Error(item.error);
  const rose = await addVariant(ctx, {
    itemId: item.value.id,
    name: "Rose",
    color: "#f7a8c8",
  });
  if (!rose.ok) throw new Error(rose.error);
  return {
    categoryId: category.value.id,
    itemId: item.value.id,
    mintId: item.value.variantId,
    roseId: rose.value.id,
  };
}

/** What's on hand of each of the yarn's variants, by name. */
async function onHand(ctx: WorkspaceContext, { itemId }: { itemId: string }) {
  const item = await getItem(ctx, itemId);
  return Object.fromEntries(
    item!.variants.map((variant) => [variant.name, variant.onHand]),
  );
}

describe("recordPurchases", () => {
  test("records every row as a purchase on the one date", async ({ ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "9.60" },
        { variantId: ids.roseId, quantity: "1.5", totalPrice: "4.00" },
      ],
    });

    expect(result.ok).toBe(true);
    expect(await onHand(ctx, ids)).toEqual({ Mint: 3, Rose: 1.5 });
    expect(await listVariantTransactions(ctx, ids.mintId)).toMatchObject([
      { type: "purchase", quantity: 3, amount: 960, date: "2026-11-02" },
    ]);
    expect(await listVariantTransactions(ctx, ids.roseId)).toMatchObject([
      { type: "purchase", quantity: 1.5, amount: 400, date: "2026-11-02" },
    ]);
  });

  test("skips the rows without an amount", async ({ ctx }) => {
    const ids = await yarn(ctx);

    for (const blank of ["", "  ", "0", "0,00"]) {
      const result = await recordPurchases(ctx, {
        date: "2026-11-02",
        rows: [
          { variantId: ids.mintId, quantity: "1", totalPrice: "" },
          { variantId: ids.roseId, quantity: blank, totalPrice: "" },
        ],
      });
      expect(result.ok).toBe(true);
    }

    expect(await onHand(ctx, ids)).toEqual({ Mint: 4, Rose: 0 });
    expect(await listVariantTransactions(ctx, ids.roseId)).toEqual([]);
  });

  test("a blank price is no price, and 0 means it was free", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "2", totalPrice: " " },
        { variantId: ids.roseId, quantity: "2", totalPrice: "0" },
      ],
    });

    expect(result.ok).toBe(true);
    expect(await listVariantTransactions(ctx, ids.mintId)).toMatchObject([
      { type: "purchase", amount: null },
    ]);
    expect(await listVariantTransactions(ctx, ids.roseId)).toMatchObject([
      { type: "purchase", amount: 0 },
    ]);
  });

  test("refuses a restock with no amounts", async ({ ctx }) => {
    const ids = await yarn(ctx);

    expect(
      await recordPurchases(ctx, {
        date: "2026-11-02",
        rows: [
          { variantId: ids.mintId, quantity: "", totalPrice: "" },
          { variantId: ids.roseId, quantity: "0", totalPrice: "" },
        ],
      }),
    ).toEqual({ ok: false, error: "nothing-to-restock" });
    expect(
      await recordPurchases(ctx, { date: "2026-11-02", rows: [] }),
    ).toEqual({ ok: false, error: "nothing-to-restock" });
  });

  test("refuses every wrong row and the date at once, saving nothing", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchases(ctx, {
      date: "2026-02-30",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "cheap" },
        { variantId: ids.roseId, quantity: "-2", totalPrice: "-1" },
      ],
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        date: "invalid-date",
        [`totalPrice.${ids.mintId}`]: "invalid-price",
        [`quantity.${ids.roseId}`]: "invalid-quantity",
        [`totalPrice.${ids.roseId}`]: "invalid-price",
      },
    });
    expect(await onHand(ctx, ids)).toEqual({ Mint: 0, Rose: 0 });
  });

  test("one wrong row refuses the right ones too", async ({ ctx }) => {
    const ids = await yarn(ctx);

    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "9.60" },
        { variantId: ids.roseId, quantity: "a few", totalPrice: "" },
      ],
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: { [`quantity.${ids.roseId}`]: "invalid-quantity" },
    });
    expect(await onHand(ctx, ids)).toEqual({ Mint: 0, Rose: 0 });
  });

  test("reads the numbers in the language they were typed in", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    const rows = [{ variantId: ids.mintId, quantity: "1.500", totalPrice: "" }];

    expect(
      await recordPurchases(ctx, {
        date: "2026-11-02",
        rows,
        typedIn: "sr-Latn",
      }),
    ).toEqual({
      ok: false,
      fieldErrors: { [`quantity.${ids.mintId}`]: "invalid-quantity" },
    });
    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows,
      typedIn: "en",
    });
    expect(result.ok).toBe(true);
    expect(await onHand(ctx, ids)).toEqual({ Mint: 1.5, Rose: 0 });
  });

  test("a variant archived meanwhile refuses the whole restock, along with other wrong rows", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await archiveVariant(ctx, ids.roseId);

    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "cheap" },
        { variantId: ids.roseId, quantity: "2", totalPrice: "" },
      ],
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        [`totalPrice.${ids.mintId}`]: "invalid-price",
        [`quantity.${ids.roseId}`]: "variant-unavailable",
      },
    });
    expect(await onHand(ctx, ids)).toMatchObject({ Mint: 0 });
  });

  test.for(["its material", "its category"])(
    "refuses a variant when %s is archived",
    async (what, { ctx }) => {
      const ids = await yarn(ctx);
      if (what === "its material") await archiveItem(ctx, ids.itemId);
      else await archiveCategory(ctx, ids.categoryId);

      expect(
        await recordPurchases(ctx, {
          date: "2026-11-02",
          rows: [{ variantId: ids.mintId, quantity: "2", totalPrice: "" }],
        }),
      ).toEqual({
        ok: false,
        fieldErrors: { [`quantity.${ids.mintId}`]: "variant-unavailable" },
      });
    },
  );

  test("an archived variant without an amount refuses nothing", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    await archiveVariant(ctx, ids.roseId);

    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "" },
        { variantId: ids.roseId, quantity: "", totalPrice: "" },
      ],
    });

    expect(result.ok).toBe(true);
  });

  test("refuses another workspace's variant, and leaves its stock alone", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    const other = await createWorkspace();
    const theirs = await yarn(other);

    const result = await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "" },
        { variantId: theirs.mintId, quantity: "2", totalPrice: "" },
        { variantId: "not-an-id", quantity: "2", totalPrice: "" },
      ],
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        [`quantity.${theirs.mintId}`]: "variant-unavailable",
        "quantity.not-an-id": "variant-unavailable",
      },
    });
    expect(await onHand(ctx, ids)).toEqual({ Mint: 0, Rose: 0 });
    expect(await onHand(other, theirs)).toEqual({ Mint: 0, Rose: 0 });
  });

  test("low-stock alerts follow for every variant restocked", async ({
    ctx,
  }) => {
    const ids = await yarn(ctx);
    const member = await addMember(ctx);
    const alerted = async () =>
      (await listNotifications(member)).map(
        (notification) =>
          notification.kind === "low-stock" && notification.variant.id,
      );
    expect((await alerted()).sort()).toEqual([ids.mintId, ids.roseId].sort());

    await recordPurchases(ctx, {
      date: "2026-11-02",
      rows: [
        { variantId: ids.mintId, quantity: "3", totalPrice: "" },
        { variantId: ids.roseId, quantity: "1", totalPrice: "" },
      ],
    });
    expect(await alerted()).toEqual([ids.roseId]);

    await recordPurchases(ctx, {
      date: "2026-11-03",
      rows: [
        { variantId: ids.mintId, quantity: "1", totalPrice: "" },
        { variantId: ids.roseId, quantity: "1", totalPrice: "" },
      ],
    });
    expect(await alerted()).toEqual([]);
  });
});
