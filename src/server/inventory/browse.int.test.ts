import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";

import { createTestFileStore } from "@tests/integration/file-store";
import { createWorkspace, test } from "@tests/integration/fixtures";
import { addVariant, createItem } from "@tests/integration/inventory";
import { variants } from "@/db/schema";
import type { StorageContext } from "@/server/files/files";
import { recordPurchase } from "@/server/ledger/transactions";
import { addExtraMaterial } from "@/server/projects/materials";
import { createProject, moveProject } from "@/server/projects/projects";

import {
  archiveCategory,
  createCategory,
  getCategory,
  listCategories,
  updateCategory,
} from "./categories";
import {
  asInUse,
  browseInventory,
  fieldValueCounts,
  fieldValueOptions,
} from "./browse";
import { archiveItem, updateItem } from "./items";
import { seedStarterCategories } from "./starter-categories";
import {
  archiveVariant,
  deleteVariant,
  setLowStockThreshold,
  updateVariant,
} from "./variants";

const { store } = createTestFileStore();

/**
 * Yarn (Color): Cotton Gold in Red and Blue, Baby Wool in Red.
 * Hooks (Size): a 3.5 mm hook without variations.
 */
async function stash(ctx: StorageContext) {
  const yarnCategory = await createCategory(ctx, {
    name: "Yarn",
    fields: [{ name: "Color", kind: "text" }],
  });
  const hookCategory = await createCategory(ctx, {
    name: "Hooks",
    fields: [{ name: "Size (mm)", kind: "number" }],
  });
  if (!yarnCategory.ok || !hookCategory.ok) throw new Error("categories");
  const [color] = (await getCategory(ctx, yarnCategory.value.id))!.fields;
  const [size] = (await getCategory(ctx, hookCategory.value.id))!.fields;

  const cotton = await createItem(ctx, {
    categoryId: yarnCategory.value.id,
    name: "Cotton Gold",
    color: "#ffffff",
    unit: "skein",
    fieldValues: { [color.id]: "Red" },
  });
  if (!cotton.ok) throw new Error(cotton.error);
  await updateVariant(ctx, {
    id: cotton.value.variantId,
    name: "Cherry",
    color: "#c8323c",
    fieldValues: { [color.id]: "Red" },
  });
  const blue = await addVariant(ctx, {
    itemId: cotton.value.id,
    name: "Navy",
    color: "#263a63",
    fieldValues: { [color.id]: "Blue" },
  });
  const wool = await createItem(ctx, {
    categoryId: yarnCategory.value.id,
    name: "Baby Wool",
    color: "#ffffff",
    unit: "gram",
    fieldValues: { [color.id]: "Red" },
  });
  const hook = await createItem(ctx, {
    categoryId: hookCategory.value.id,
    name: "Ergonomic hook",
    color: "#ffffff",
    unit: "piece",
    fieldValues: { [size.id]: "3.5" },
  });
  if (!blue.ok || !wool.ok || !hook.ok) throw new Error("items");
  return {
    yarnId: yarnCategory.value.id,
    hooksId: hookCategory.value.id,
    color,
    size,
    cottonId: cotton.value.id,
    cherryId: cotton.value.variantId,
    navyId: blue.value.id,
    woolId: wool.value.id,
    woolVariantId: wool.value.variantId,
    hookId: hook.value.id,
  };
}

/** What a browse shows, as "Item: variant" lines. */
async function shown(
  ctx: StorageContext,
  filter: Parameters<typeof browseInventory>[1] = {},
) {
  const browsed = await browseInventory(ctx, filter);
  return browsed.map(({ item, name }) => `${item.name}: ${name || "—"}`);
}

/** Starts a project using `quantity` of the variant, which reserves it. */
async function reserveFor(
  ctx: StorageContext,
  name: string,
  use: { variantId: string; quantity: string },
) {
  const project = await createProject(
    { ...ctx, files: store },
    {
      name,
      patternId: "",
      clientName: "",
      dueDate: "",
      agreedPrice: "",
      notes: "",
    },
  );
  if (!project.ok) throw new Error("project");
  const { id } = project.value;
  const added = await addExtraMaterial(ctx, { projectId: id, ...use });
  if (!added.ok) throw new Error("material");
  const moved = await moveProject(ctx, { id, to: "in_progress" });
  if (!moved.ok) throw new Error("move");
  return id;
}

describe("browseInventory", () => {
  test("lists the workspace's variants by item name, then oldest first", async ({
    ctx,
  }) => {
    await stash(ctx);
    await stash(await createWorkspace());

    expect(await shown(ctx)).toEqual([
      "Baby Wool: —",
      "Cotton Gold: Cherry",
      "Cotton Gold: Navy",
      "Ergonomic hook: —",
    ]);
  });

  test("gives each variant its item, category, stock and the projects reserving it", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    await updateItem(ctx, {
      id: ids.cottonId,
      name: "Cotton Gold",
      unit: "skein",
      gramsPerSkein: "100",
      metersPerSkein: "330",
    });
    await recordPurchase(ctx, {
      variantId: ids.cherryId,
      quantity: "2",
      totalPrice: "6.00",
      date: "2026-11-02",
    });
    const cardigan = await reserveFor(ctx, "Cardigan", {
      variantId: ids.cherryId,
      quantity: "1.5",
    });
    const hat = await reserveFor(ctx, "Hat", {
      variantId: ids.cherryId,
      quantity: "1",
    });

    const [cherry, navy] = await browseInventory(ctx, {
      search: "Cotton Gold",
    });

    expect(cherry).toEqual({
      id: ids.cherryId,
      name: "Cherry",
      color: "#c8323c",
      photoId: null,
      fieldValues: { [ids.color.id]: "Red" },
      notes: "",
      archived: false,
      onHand: 2,
      reserved: 2.5,
      available: -0.5,
      averageUnitCost: 300,
      lowStockThreshold: null,
      effectiveThreshold: null,
      lowStock: false,
      item: {
        id: ids.cottonId,
        name: "Cotton Gold",
        unit: "skein",
        gramsPerSkein: 100,
        metersPerSkein: 330,
        archived: false,
        hasVariations: true,
      },
      category: {
        id: ids.yarnId,
        name: "Yarn",
        placeholder: null,
        archived: false,
      },
      // The latest started first.
      reservations: [
        {
          projectId: hat,
          projectName: "Hat",
          status: "in_progress",
          quantity: 1,
        },
        {
          projectId: cardigan,
          projectName: "Cardigan",
          status: "in_progress",
          quantity: 1.5,
        },
      ],
    });
    expect(navy).toMatchObject({
      id: ids.navyId,
      onHand: 0,
      averageUnitCost: null,
      reservations: [],
    });
  });

  test("gives variants their category's placeholder", async ({ ctx }) => {
    await seedStarterCategories(ctx.db, {
      workspaceId: ctx.workspaceId,
      locale: "en",
    });
    for (const { id, name } of await listCategories(ctx)) {
      const created = await createItem(ctx, {
        categoryId: id,
        name: `From ${name}`,
        color: "#ffffff",
        unit: "piece",
      });
      if (!created.ok) throw new Error(created.error);
    }

    const browsed = await browseInventory(ctx);

    expect(
      browsed.map(({ category }) => [category.name, category.placeholder]),
    ).toEqual([
      ["Buttons", null],
      ["Hooks", "hook"],
      ["Notions", null],
      ["Safety eyes", null],
      ["Stuffing", null],
      ["Yarn", "yarn"],
    ]);
  });

  test("searches item names, case-insensitively and by part", async ({
    ctx,
  }) => {
    await stash(ctx);

    expect(await shown(ctx, { search: "  gold " })).toEqual([
      "Cotton Gold: Cherry",
      "Cotton Gold: Navy",
    ]);
  });

  test("searches variant names, showing just the matching variants", async ({
    ctx,
  }) => {
    await stash(ctx);

    expect(await shown(ctx, { search: "navy" })).toEqual(["Cotton Gold: Navy"]);
  });

  test("searches category field values, showing just the matching variants", async ({
    ctx,
  }) => {
    await stash(ctx);

    expect(await shown(ctx, { search: "RE" })).toEqual([
      "Baby Wool: —",
      "Cotton Gold: Cherry",
    ]);
    // However the maker's language writes the number.
    expect(await shown(ctx, { search: "3.5" })).toEqual(["Ergonomic hook: —"]);
    expect(await shown(ctx, { search: "3,5" })).toEqual(["Ergonomic hook: —"]);
  });

  test("takes search text literally", async ({ ctx }) => {
    const ids = await stash(ctx);
    const blend = await createItem(ctx, {
      categoryId: ids.yarnId,
      name: "Blend",
      color: "#ffffff",
      unit: "skein",
      fieldValues: { [ids.color.id]: "50% red_ish" },
    });
    if (!blend.ok) throw new Error("item");

    expect(await shown(ctx, { search: "%" })).toEqual(["Blend: —"]);
    expect(await shown(ctx, { search: "red_" })).toEqual(["Blend: —"]);
    expect(await shown(ctx, { search: "50%red" })).toEqual([]);
  });

  test("filters by category", async ({ ctx }) => {
    const ids = await stash(ctx);

    expect(await shown(ctx, { categoryId: ids.hooksId })).toEqual([
      "Ergonomic hook: —",
    ]);
  });

  test("filters by field values, ignoring case, showing just the matching variants", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);

    expect(
      await shown(ctx, {
        categoryId: ids.yarnId,
        fieldValues: { [ids.color.id]: ["RED"] },
      }),
    ).toEqual(["Baby Wool: —", "Cotton Gold: Cherry"]);
  });

  test("filters by number field values", async ({ ctx }) => {
    const ids = await stash(ctx);

    expect(
      await shown(ctx, { fieldValues: { [ids.size.id]: ["3,5"] } }),
    ).toEqual(["Ergonomic hook: —"]);
    expect(await shown(ctx, { fieldValues: { [ids.size.id]: ["4"] } })).toEqual(
      [],
    );
    // What isn't a number matches nothing, and leaves the other values be.
    expect(
      await shown(ctx, { fieldValues: { [ids.size.id]: ["big", "3.5"] } }),
    ).toEqual(["Ergonomic hook: —"]);
    expect(
      await shown(ctx, { fieldValues: { [ids.size.id]: ["big"] } }),
    ).toEqual([]);
  });

  test("shows variants with any of the values wanted of one field", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    const green = await addVariant(ctx, {
      itemId: ids.cottonId,
      name: "Moss",
      color: "#4f6f3a",
      fieldValues: { [ids.color.id]: "Green" },
    });
    if (!green.ok) throw new Error(green.error);

    expect(
      await shown(ctx, {
        categoryId: ids.yarnId,
        fieldValues: { [ids.color.id]: ["Blue", "Green"] },
      }),
    ).toEqual(["Cotton Gold: Navy", "Cotton Gold: Moss"]);
  });

  test("shows only variants matching every field wanted", async ({ ctx }) => {
    const ids = await stash(ctx);
    await updateCategory(ctx, {
      id: ids.yarnId,
      name: "Yarn",
      fields: [ids.color, { name: "Fibre", kind: "text" }],
    });
    const fibre = (await getCategory(ctx, ids.yarnId))!.fields[1];
    for (const [id, name, color, fibreValue] of [
      [ids.cherryId, "Cherry", "Red", "Cotton"],
      [ids.navyId, "Navy", "Blue", "Cotton"],
      [ids.woolVariantId, "", "Red", "Wool"],
    ]) {
      const updated = await updateVariant(ctx, {
        id,
        name,
        color: "#ffffff",
        fieldValues: { [ids.color.id]: color, [fibre.id]: fibreValue },
      });
      if (!updated.ok) throw new Error("variant");
    }

    expect(
      await shown(ctx, {
        categoryId: ids.yarnId,
        fieldValues: { [ids.color.id]: ["Red"], [fibre.id]: ["Cotton"] },
      }),
    ).toEqual(["Cotton Gold: Cherry"]);
    expect(
      await shown(ctx, {
        categoryId: ids.yarnId,
        fieldValues: {
          [ids.color.id]: ["Red", "Blue"],
          [fibre.id]: ["Cotton"],
        },
      }),
    ).toEqual(["Cotton Gold: Cherry", "Cotton Gold: Navy"]);
  });

  test("ignores blank field filters", async ({ ctx }) => {
    const ids = await stash(ctx);

    expect(
      await shown(ctx, {
        categoryId: ids.hooksId,
        fieldValues: { [ids.size.id]: [" "] },
      }),
    ).toEqual(["Ergonomic hook: —"]);
  });

  test("filters by low stock, showing just the variants running low", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    // Yarn alerts at 2 by default; Navy at 0; hooks never.
    await updateCategory(ctx, {
      id: ids.yarnId,
      name: "Yarn",
      fields: [ids.color],
      defaultLowStockThreshold: "2",
    });
    await setLowStockThreshold(ctx, { id: ids.navyId, threshold: "0" });
    for (const [variantId, quantity] of [
      [ids.cherryId, "2"],
      [ids.navyId, "1"],
      [ids.woolVariantId, "50"],
    ]) {
      const bought = await recordPurchase(ctx, {
        variantId,
        quantity,
        totalPrice: "5",
        date: "2026-11-02",
      });
      if (!bought.ok) throw new Error(bought.error);
    }

    expect(await shown(ctx, { lowStock: true })).toEqual([
      "Cotton Gold: Cherry",
    ]);
  });

  test("tells items with variations apart, even when the filter shows only their unnamed variant", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    await updateCategory(ctx, {
      id: ids.yarnId,
      name: "Yarn",
      fields: [ids.color],
      defaultLowStockThreshold: "2",
    });
    const cream = await addVariant(ctx, {
      itemId: ids.woolId,
      name: "Cream",
      color: "#f6eedd",
    });
    if (!cream.ok) throw new Error(cream.error);
    // As materials are from when adding a second variant asked only its name.
    await ctx.db
      .update(variants)
      .set({ name: "" })
      .where(eq(variants.id, ids.woolVariantId));
    await setLowStockThreshold(ctx, { id: cream.value.id, threshold: "0" });
    const bought = await recordPurchase(ctx, {
      variantId: cream.value.id,
      quantity: "1",
      totalPrice: "5",
      date: "2026-11-02",
    });
    if (!bought.ok) throw new Error(bought.error);

    const [wool] = await browseInventory(ctx, { lowStock: true });
    const [hook] = await browseInventory(ctx, { categoryId: ids.hooksId });

    expect(wool).toMatchObject({
      id: ids.woolVariantId,
      name: "",
      item: { name: "Baby Wool", hasVariations: true },
    });
    expect(hook).toMatchObject({
      name: "",
      item: { name: "Ergonomic hook", hasVariations: false },
    });
  });

  test("tells an item left with just a named variant as having variations", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    const cream = await addVariant(ctx, {
      itemId: ids.woolId,
      name: "Cream",
      color: "#f6eedd",
    });
    if (!cream.ok) throw new Error(cream.error);
    const deleted = await deleteVariant(ctx, ids.woolVariantId);
    if (!deleted.ok) throw new Error(deleted.error);

    const [wool] = await browseInventory(ctx, { search: "Baby Wool" });

    expect(wool).toMatchObject({
      name: "Cream",
      item: { hasVariations: true },
    });
  });

  test("hides archived variants, items and categories, and shows only them when asked", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    await archiveVariant(ctx, ids.navyId);
    await archiveItem(ctx, ids.woolId);
    await archiveCategory(ctx, ids.hooksId);

    expect(await shown(ctx)).toEqual(["Cotton Gold: Cherry"]);
    expect(await shown(ctx, { archived: true })).toEqual([
      "Baby Wool: —",
      "Cotton Gold: Navy",
      "Ergonomic hook: —",
    ]);
  });
});

describe("fieldValueCounts", () => {
  test("counts the category's variants with each value, ignoring case", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    const rose = await addVariant(ctx, {
      itemId: ids.cottonId,
      name: "Rose",
      color: "#d86a86",
      fieldValues: { [ids.color.id]: "red" },
    });
    if (!rose.ok) throw new Error(rose.error);

    expect(await fieldValueCounts(ctx, ids.yarnId)).toEqual({
      [ids.color.id]: [
        { value: "Blue", count: 1 },
        { value: "Red", count: 3 },
      ],
    });
  });

  test("counts only what's archived when asked, and leaves out fields without values", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    await archiveVariant(ctx, ids.navyId);

    expect(await fieldValueCounts(ctx, ids.yarnId)).toEqual({
      [ids.color.id]: [{ value: "Red", count: 2 }],
    });
    expect(await fieldValueCounts(ctx, ids.yarnId, { archived: true })).toEqual(
      { [ids.color.id]: [{ value: "Blue", count: 1 }] },
    );
    expect(
      await fieldValueCounts(ctx, ids.hooksId, { archived: true }),
    ).toEqual({});
  });

  test("counts an archived category's variants as archived", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);
    await archiveCategory(ctx, ids.hooksId);

    expect(await fieldValueCounts(ctx, ids.hooksId)).toEqual({});
    expect(
      await fieldValueCounts(ctx, ids.hooksId, { archived: true }),
    ).toEqual({ [ids.size.id]: [{ value: "3.5", count: 1 }] });
  });

  test("knows nothing of another workspace's category", async ({ ctx }) => {
    const ids = await stash(await createWorkspace());

    expect(await fieldValueCounts(ctx, ids.yarnId)).toEqual({});
  });
});

describe("asInUse", () => {
  const inUse = (...values: string[]) =>
    values.map((value) => ({ value, count: 1 }));

  test("writes wanted values as those in use, each once, and keeps the others", () => {
    const color = { id: "color", name: "Color", kind: "text" } as const;
    const size = { id: "size", name: "Size (mm)", kind: "number" } as const;

    expect(
      asInUse(color, ["red", "RED ", "Green"], inUse("Blue", "Red")),
    ).toEqual(["Red", "Green"]);
    expect(asInUse(size, ["3,5", "big"], inUse("3.5", "4"))).toEqual([
      "3.5",
      "big",
    ]);
    expect(asInUse(color, ["Red"])).toEqual(["Red"]);
  });
});

describe("fieldValueOptions", () => {
  test("lists each field's values in use in the category, once each, in order", async ({
    ctx,
  }) => {
    const ids = await stash(ctx);

    expect(await fieldValueOptions(ctx, ids.yarnId)).toEqual({
      [ids.color.id]: ["Blue", "Red"],
    });
  });
});
