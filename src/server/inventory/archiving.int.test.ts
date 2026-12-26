import { describe, expect } from "vitest";

import {
  createWorkspace,
  recordHistory,
  test,
} from "@tests/integration/fixtures";
import type { WorkspaceContext } from "@/server/context";

import {
  archiveCategory,
  createCategory,
  deleteCategory,
  getCategory,
  listCategories,
  restoreCategory,
} from "./categories";
import {
  archiveItem,
  createItem,
  deleteItem,
  firstVariant,
  getItem,
  restoreItem,
} from "./items";
import {
  addVariant,
  archiveVariant,
  deleteVariant,
  restoreVariant,
  updateVariant,
} from "./variants";

// Records that history refers to can only be archived; the rest can be
// deleted. "History" is any transaction, reservation or pattern.

async function yarnWithTwoColours(ctx: WorkspaceContext) {
  const category = await createCategory(ctx, { name: "Yarn", fields: [] });
  if (!category.ok) throw new Error(category.error);
  const item = await createItem(ctx, {
    categoryId: category.value.id,
    name: "Cotton Gold",
    color: "#ffffff",
    unit: "skein",
  });
  if (!item.ok) throw new Error(item.error);
  await updateVariant(ctx, {
    id: item.value.variantId,
    name: "Red",
    color: "#c8323c",
    fieldValues: {},
  });
  const blue = await addVariant(ctx, {
    itemId: item.value.id,
    name: "Blue",
    color: "#4a7fc6",
  });
  if (!blue.ok) throw new Error(blue.error);
  return {
    categoryId: category.value.id,
    itemId: item.value.id,
    redId: item.value.variantId,
    blueId: blue.value.id,
  };
}

async function variantNames(ctx: WorkspaceContext, itemId: string) {
  const item = await getItem(ctx, itemId);
  return item?.variants.map(({ name, archived }) => ({ name, archived }));
}

describe("variants", () => {
  test("one no history refers to can be deleted", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);

    const result = await deleteVariant(ctx, yarn.blueId);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
    ]);
  });

  test("one history refers to can't be deleted, only archived", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await recordHistory(ctx, { variantId: yarn.blueId });

    const deleted = await deleteVariant(ctx, yarn.blueId);
    const archived = await archiveVariant(ctx, yarn.blueId);

    expect(deleted).toEqual({ ok: false, error: "in-history" });
    expect(archived).toEqual({ ok: true, value: undefined });
    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
      { name: "Blue", archived: true },
    ]);
  });

  test("an archived one can be restored", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);

    const result = await restoreVariant(ctx, yarn.blueId);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
      { name: "Blue", archived: false },
    ]);
  });

  test("an item's last variant can't be deleted: the item is deleted instead", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await deleteVariant(ctx, yarn.blueId);

    const result = await deleteVariant(ctx, yarn.redId);

    expect(result).toEqual({ ok: false, error: "last-variant" });
  });

  test("an item's last active variant can't be deleted while the others are archived", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);

    const result = await deleteVariant(ctx, yarn.redId);

    expect(result).toEqual({ ok: false, error: "last-variant" });
    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
      { name: "Blue", archived: true },
    ]);
  });

  test("an item's last active variant can't be archived: the item is archived instead", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);

    const result = await archiveVariant(ctx, yarn.redId);

    expect(result).toEqual({ ok: false, error: "last-variant" });
  });

  test("archiving an item's last active variant with its item archives the item, and restoring brings it back", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);

    const archived = await archiveVariant(ctx, yarn.redId, { withItem: true });

    expect(archived).toEqual({ ok: true, value: undefined });
    expect(await getItem(ctx, yarn.itemId)).toMatchObject({
      archived: true,
      variants: [
        { name: "Red", archived: false },
        { name: "Blue", archived: true },
      ],
    });

    const restored = await restoreVariant(ctx, yarn.redId);

    expect(restored).toEqual({ ok: true, value: undefined });
    expect(await getItem(ctx, yarn.itemId)).toMatchObject({
      archived: false,
      variants: [
        { name: "Red", archived: false },
        { name: "Blue", archived: true },
      ],
    });
  });

  test("restoring an archived one of an archived item restores both", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);
    await archiveItem(ctx, yarn.itemId);

    await restoreVariant(ctx, yarn.blueId);

    expect(await getItem(ctx, yarn.itemId)).toMatchObject({ archived: false });
    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
      { name: "Blue", archived: false },
    ]);
  });

  test("deleting an item's last active variant with its item deletes the item and its archived variants", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);

    const result = await deleteVariant(ctx, yarn.redId, { withItem: true });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getItem(ctx, yarn.itemId)).toBeUndefined();
  });

  test("an item's last active variant can't be deleted with its item when history refers to an archived one", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveVariant(ctx, yarn.blueId);
    await recordHistory(ctx, { variantId: yarn.blueId });

    const result = await deleteVariant(ctx, yarn.redId, { withItem: true });

    expect(result).toEqual({ ok: false, error: "in-history" });
    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
      { name: "Blue", archived: true },
    ]);
  });

  test("one that isn't the last active never takes its item along", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);

    await archiveVariant(ctx, yarn.blueId, { withItem: true });
    expect(await getItem(ctx, yarn.itemId)).toMatchObject({ archived: false });
    await deleteVariant(ctx, yarn.blueId, { withItem: true });

    expect(await variantNames(ctx, yarn.itemId)).toEqual([
      { name: "Red", archived: false },
    ]);
  });

  test("another workspace's can't be archived, deleted or restored with its item", async ({
    ctx,
  }) => {
    const other = await createWorkspace();
    const theirs = await yarnWithTwoColours(other);
    await deleteVariant(other, theirs.blueId);
    const refused = { ok: false, error: "not-found" };

    expect(await archiveVariant(ctx, theirs.redId, { withItem: true })).toEqual(
      refused,
    );
    expect(await deleteVariant(ctx, theirs.redId, { withItem: true })).toEqual(
      refused,
    );
    await archiveItem(other, theirs.itemId);
    expect(await restoreVariant(ctx, theirs.redId)).toEqual(refused);
    expect(await getItem(other, theirs.itemId)).toMatchObject({
      archived: true,
    });
  });

  test("another workspace's can't be deleted or archived", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await yarnWithTwoColours(other);

    expect(await deleteVariant(ctx, theirs.blueId)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await archiveVariant(ctx, theirs.blueId)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await variantNames(other, theirs.itemId)).toEqual([
      { name: "Red", archived: false },
      { name: "Blue", archived: false },
    ]);
  });
});

describe("items", () => {
  test("one no history refers to is deleted with its variants", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);

    const result = await deleteItem(ctx, yarn.itemId);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getItem(ctx, yarn.itemId)).toBeUndefined();
  });

  test.for([
    ["the item", (yarn) => ({ itemId: yarn.itemId })],
    ["one of its variants", (yarn) => ({ variantId: yarn.blueId })],
  ] as const satisfies [
    string,
    (yarn: Awaited<ReturnType<typeof yarnWithTwoColours>>) => object,
  ][])(
    "one whose history refers to %s can't be deleted, only archived",
    async ([, refersTo], { ctx }) => {
      const yarn = await yarnWithTwoColours(ctx);
      await recordHistory(ctx, refersTo(yarn));

      const deleted = await deleteItem(ctx, yarn.itemId);
      const archived = await archiveItem(ctx, yarn.itemId);

      expect(deleted).toEqual({ ok: false, error: "in-history" });
      expect(archived).toEqual({ ok: true, value: undefined });
      expect(await getItem(ctx, yarn.itemId)).toMatchObject({
        archived: true,
      });
    },
  );

  test("an archived one can be restored", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveItem(ctx, yarn.itemId);

    const result = await restoreItem(ctx, yarn.itemId);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getItem(ctx, yarn.itemId)).toMatchObject({ archived: false });
  });

  test("one opens on its first active variant", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);
    const opensOn = async () =>
      firstVariant((await getItem(ctx, yarn.itemId))!).name;

    expect(await opensOn()).toBe("Red");
    await archiveVariant(ctx, yarn.redId);
    expect(await opensOn()).toBe("Blue");

    // With none active, on its first.
    const { variants } = (await getItem(ctx, yarn.itemId))!;
    const none = variants.map((each) => ({ ...each, archived: true }));
    expect(firstVariant({ variants: none }).name).toBe("Red");
  });

  test("an archived one takes no new variants", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveItem(ctx, yarn.itemId);

    const result = await addVariant(ctx, {
      itemId: yarn.itemId,
      name: "Pink",
      color: "#ef9fc0",
    });

    expect(result).toEqual({ ok: false, error: "item-archived" });
  });

  test("another workspace's can't be deleted", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await yarnWithTwoColours(other);

    const result = await deleteItem(ctx, theirs.itemId);

    expect(result).toEqual({ ok: false, error: "not-found" });
    expect(await getItem(other, theirs.itemId)).toBeDefined();
  });
});

describe("categories", () => {
  test("one no history refers to is deleted with its items", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);

    const result = await deleteCategory(ctx, yarn.categoryId);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getCategory(ctx, yarn.categoryId)).toBeUndefined();
    expect(await getItem(ctx, yarn.itemId)).toBeUndefined();
  });

  test.for([
    ["the category", (yarn) => ({ categoryId: yarn.categoryId })],
    ["one of its items", (yarn) => ({ itemId: yarn.itemId })],
    ["a variant of one of its items", (yarn) => ({ variantId: yarn.redId })],
  ] as const satisfies [
    string,
    (yarn: Awaited<ReturnType<typeof yarnWithTwoColours>>) => object,
  ][])(
    "one whose history refers to %s can't be deleted, only archived",
    async ([, refersTo], { ctx }) => {
      const yarn = await yarnWithTwoColours(ctx);
      await recordHistory(ctx, refersTo(yarn));

      const deleted = await deleteCategory(ctx, yarn.categoryId);
      const archived = await archiveCategory(ctx, yarn.categoryId);

      expect(deleted).toEqual({ ok: false, error: "in-history" });
      expect(archived).toEqual({ ok: true, value: undefined });
      expect(await getItem(ctx, yarn.itemId)).toBeDefined();
    },
  );

  test("archived ones are hidden from the list unless asked for", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await createCategory(ctx, { name: "Hooks", fields: [] });

    await archiveCategory(ctx, yarn.categoryId);

    expect((await listCategories(ctx)).map(({ name }) => name)).toEqual([
      "Hooks",
    ]);
    expect(
      (await listCategories(ctx, { archived: true })).map(({ name }) => name),
    ).toEqual(["Yarn"]);
  });

  test("an archived one can be restored", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveCategory(ctx, yarn.categoryId);

    const result = await restoreCategory(ctx, yarn.categoryId);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getCategory(ctx, yarn.categoryId)).toMatchObject({
      archived: false,
    });
  });

  test("an archived one takes no new items", async ({ ctx }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveCategory(ctx, yarn.categoryId);

    const result = await createItem(ctx, {
      categoryId: yarn.categoryId,
      name: "Baby wool",
      color: "#ffffff",
      unit: "skein",
    });

    expect(result).toEqual({ ok: false, error: "category-archived" });
  });

  test("an archived one takes no new variants for its items", async ({
    ctx,
  }) => {
    const yarn = await yarnWithTwoColours(ctx);
    await archiveCategory(ctx, yarn.categoryId);

    const result = await addVariant(ctx, {
      itemId: yarn.itemId,
      name: "Pink",
      color: "#ef9fc0",
    });

    expect(result).toEqual({ ok: false, error: "category-archived" });
  });

  test("another workspace's can't be deleted or archived", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await yarnWithTwoColours(other);

    expect(await deleteCategory(ctx, theirs.categoryId)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await archiveCategory(ctx, theirs.categoryId)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await getCategory(other, theirs.categoryId)).toMatchObject({
      archived: false,
    });
  });
});
