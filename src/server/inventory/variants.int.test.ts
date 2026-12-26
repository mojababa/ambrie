import { describe, expect } from "vitest";

import { createWorkspace, test } from "@tests/integration/fixtures";
import { addVariant, createItem } from "@tests/integration/inventory";
import type { StorageContext } from "@/server/files/files";
import { recordPurchase } from "@/server/ledger/transactions";

import { createCategory, getCategory, updateCategory } from "./categories";
import { getItem } from "./items";
import { getVariant, updateVariant } from "./variants";

/**
 * A yarn item without variations, in a category with Brand, Color and Hook
 * (mm), a number.
 */
async function cottonGold(ctx: StorageContext) {
  const created = await createCategory(ctx, {
    name: "Yarn",
    fields: [
      { name: "Brand", kind: "text" },
      { name: "Color", kind: "text" },
      { name: "Hook (mm)", kind: "number" },
    ],
  });
  if (!created.ok) throw new Error(created.error);
  const [brand, color, hook] = (await getCategory(ctx, created.value.id))!
    .fields;
  const item = await createItem(ctx, {
    categoryId: created.value.id,
    name: "Cotton Gold",
    color: "#c8323c",
    unit: "skein",
    fieldValues: { [brand.id]: "Alize", [color.id]: "Red" },
  });
  if (!item.ok) throw new Error(item.error);
  return {
    categoryId: created.value.id,
    itemId: item.value.id,
    defaultVariantId: item.value.variantId,
    brand,
    color,
    hook,
  };
}

describe("updateVariant", () => {
  test("changes its name, colour and field values", async ({ ctx }) => {
    const yarn = await cottonGold(ctx);

    const result = await updateVariant(ctx, {
      id: yarn.defaultVariantId,
      name: "Red",
      color: "#7D1F35",
      fieldValues: { [yarn.brand.id]: "Alize", [yarn.color.id]: "Cherry" },
    });

    expect(result).toEqual({ ok: true, value: undefined });
    expect((await getItem(ctx, yarn.itemId))!.variants).toEqual([
      expect.objectContaining({
        name: "Red",
        color: "#7d1f35",
        fieldValues: { [yarn.brand.id]: "Alize", [yarn.color.id]: "Cherry" },
      }),
    ]);
  });

  test("writes, changes and clears its notes", async ({ ctx }) => {
    const yarn = await cottonGold(ctx);
    const save = (notes?: string) =>
      updateVariant(ctx, {
        id: yarn.defaultVariantId,
        name: "Red",
        color: "#c8323c",
        fieldValues: {},
        notes,
      });
    const notes = async () =>
      (await getVariant(ctx, yarn.defaultVariantId))!.variant.notes;

    // Its lines stay as they were written, without the blank ones around.
    await save("\n  Bought in Novi Sad.\nWash at 30.\n\n");
    expect(await notes()).toBe("  Bought in Novi Sad.\nWash at 30.");

    // An edit that leaves them out doesn't erase them; a blank one does.
    await save(undefined);
    expect(await notes()).toBe("  Bought in Novi Sad.\nWash at 30.");
    await save(" ");
    expect(await notes()).toBe("");
  });

  test("lets the only variant of an item stay unnamed", async ({ ctx }) => {
    const yarn = await cottonGold(ctx);

    const result = await updateVariant(ctx, {
      id: yarn.defaultVariantId,
      name: "",
      color: "#ffffff",
      fieldValues: {},
    });

    expect(result).toEqual({ ok: true, value: undefined });
  });

  test("requires a name once the item has other variants", async ({ ctx }) => {
    const yarn = await cottonGold(ctx);
    await addVariant(ctx, {
      itemId: yarn.itemId,
      name: "Blue",
      color: "#4a7fc6",
    });

    const result = await updateVariant(ctx, {
      id: yarn.defaultVariantId,
      name: "",
      color: "",
      fieldValues: { [yarn.hook.id]: "3.5mm" },
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        name: "name-required",
        color: "color-required",
        [`field.${yarn.hook.id}`]: "invalid-number",
      },
    });
  });

  test("refuses a missing or wrong colour, keeping the one it has", async ({
    ctx,
  }) => {
    const yarn = await cottonGold(ctx);
    const edit = {
      id: yarn.defaultVariantId,
      name: "Red",
      fieldValues: {},
    };

    expect(await updateVariant(ctx, { ...edit, color: "" })).toEqual({
      ok: false,
      fieldErrors: { color: "color-required" },
    });
    expect(await updateVariant(ctx, { ...edit, color: "Juniper" })).toEqual({
      ok: false,
      fieldErrors: { color: "invalid-color" },
    });
    expect((await getItem(ctx, yarn.itemId))!.variants[0]).toMatchObject({
      name: "",
      color: "#c8323c",
    });
  });

  test("refuses another workspace's variant", async ({ ctx }) => {
    const theirs = await cottonGold(await createWorkspace());

    const result = await updateVariant(ctx, {
      id: theirs.defaultVariantId,
      name: "Mine now",
      color: "#ffffff",
      fieldValues: {},
    });

    expect(result).toEqual({ ok: false, error: "not-found" });
  });
});

describe("removing a category field", () => {
  test("drops that field's values from the category's variants", async ({
    ctx,
  }) => {
    const yarn = await cottonGold(ctx);

    await updateCategory(ctx, {
      id: yarn.categoryId,
      name: "Yarn",
      fields: [{ id: yarn.color.id, name: "Color", kind: "text" }],
    });

    expect((await getItem(ctx, yarn.itemId))!.variants[0].fieldValues).toEqual({
      [yarn.color.id]: "Red",
    });
  });
});

describe("getVariant", () => {
  test("returns the variant with its stock and its item", async ({ ctx }) => {
    const yarn = await cottonGold(ctx);
    const blue = await addVariant(ctx, {
      itemId: yarn.itemId,
      name: "Blue",
      color: "#4a7fc6",
    });
    if (!blue.ok) throw new Error(blue.error);
    await recordPurchase(ctx, {
      variantId: blue.value.id,
      quantity: "2",
      totalPrice: "7.00",
      date: "2026-11-02",
    });

    const found = await getVariant(ctx, blue.value.id);

    expect(found?.variant).toEqual({
      id: blue.value.id,
      name: "Blue",
      color: "#4a7fc6",
      photoId: null,
      fieldValues: {},
      notes: "",
      archived: false,
      onHand: 2,
      reserved: 0,
      available: 2,
      averageUnitCost: 350,
      lowStockThreshold: null,
      effectiveThreshold: null,
      lowStock: false,
    });
    expect(found?.item).toMatchObject({
      id: yarn.itemId,
      name: "Cotton Gold",
      unit: "skein",
      category: { id: yarn.categoryId, name: "Yarn" },
    });
  });

  test("finds nothing in another workspace", async ({ ctx }) => {
    const theirs = await cottonGold(await createWorkspace());

    expect(await getVariant(ctx, theirs.defaultVariantId)).toBeUndefined();
  });
});
