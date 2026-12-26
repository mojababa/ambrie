import { describe, expect } from "vitest";

import { addMember, createWorkspace, test } from "@tests/integration/fixtures";
import type { StorageContext } from "@/server/files/files";
import { listVariantTransactions } from "@/server/ledger/transactions";
import { listNotifications } from "@/server/notifications/notifications";

import { addToInventory, itemsToAddTo, type AddInput } from "./adding";
import { browseInventory } from "./browse";
import { archiveCategory, createCategory, getCategory } from "./categories";
import { archiveItem, getItem, updateItem } from "./items";
import { archiveVariant, deleteVariant } from "./variants";

/** A category with Brand, a text, and Hook (mm), a number. */
async function yarnCategory(ctx: StorageContext) {
  const created = await createCategory(ctx, {
    name: "Yarn",
    fields: [
      { name: "Brand", kind: "text" },
      { name: "Hook (mm)", kind: "number" },
    ],
    defaultLowStockThreshold: "1",
  });
  if (!created.ok) throw new Error(created.error);
  const [brand, hook] = (await getCategory(ctx, created.value.id))!.fields;
  return { id: created.value.id, brand, hook };
}

/** The form for a new yarn as filled in, with `typed` over it. */
function yarn(categoryId: string, typed: Partial<AddInput> = {}): AddInput {
  return {
    categoryId,
    name: "Cotton DK",
    color: "#6fd3a0",
    unit: "skein",
    ...typed,
  };
}

/** Adds what must go through. */
async function add(ctx: StorageContext, input: AddInput) {
  const added = await addToInventory(ctx, input);
  if (!added.ok) throw new Error(JSON.stringify(added));
  return added.value;
}

/** What the workspace's inventory lists, as "material / variant". */
async function listed(ctx: StorageContext) {
  const variants = await browseInventory(ctx);
  return variants.map(({ item, name }) => `${item.name} / ${name}`);
}

describe("adding a new material", () => {
  test("adds it with its first variant, as typed", async ({ ctx }) => {
    const category = await yarnCategory(ctx);

    const added = await add(ctx, {
      categoryId: category.id,
      name: " Cotton Gold ",
      variantName: " Mint ",
      color: "#3E6B5A",
      fieldValues: {
        [category.brand.id]: " Alize ",
        [category.hook.id]: "2,5",
      },
      unit: "skein",
      gramsPerSkein: "100",
      metersPerSkein: "330,5",
      lowStockThreshold: "2",
      notes: "\nFrom Novi Sad.\nWash at 30.\n",
    });

    expect(await getItem(ctx, added.itemId)).toEqual({
      id: added.itemId,
      name: "Cotton Gold",
      unit: "skein",
      gramsPerSkein: 100,
      metersPerSkein: 330.5,
      archived: false,
      category: expect.objectContaining({ id: category.id, name: "Yarn" }),
      variants: [
        {
          id: added.variantId,
          name: "Mint",
          color: "#3e6b5a",
          photoId: null,
          fieldValues: {
            [category.brand.id]: "Alize",
            [category.hook.id]: "2.5",
          },
          notes: "From Novi Sad.\nWash at 30.",
          archived: false,
          onHand: 0,
          reserved: 0,
          available: 0,
          averageUnitCost: null,
          lowStockThreshold: 2,
          effectiveThreshold: 2,
          lowStock: true,
        },
      ],
    });
  });

  test("needs no variant name, and a blank alert is the category's", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);

    const added = await add(
      ctx,
      yarn(category.id, { variantName: " ", lowStockThreshold: "" }),
    );

    expect((await getItem(ctx, added.itemId))!.variants).toEqual([
      expect.objectContaining({
        name: "",
        lowStockThreshold: null,
        effectiveThreshold: 1,
      }),
    ]);
  });
});

describe("adding to a material the maker has", () => {
  test("matches its name in any case, keeping its unit and skein size", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const mint = await add(
      ctx,
      yarn(category.id, { variantName: "Mint", gramsPerSkein: "50" }),
    );

    const rose = await add(
      ctx,
      yarn(category.id, {
        name: "  cotton dk ",
        variantName: "Rose",
        color: "#f7a8c8",
        unit: "gram",
        // Not even checked: the form has them locked.
        gramsPerSkein: "heavy",
        metersPerSkein: "125",
      }),
    );

    expect(rose.itemId).toBe(mint.itemId);
    const item = (await getItem(ctx, mint.itemId))!;
    expect(item).toMatchObject({
      name: "Cotton DK",
      unit: "skein",
      gramsPerSkein: 50,
      metersPerSkein: null,
    });
    expect(item.variants).toEqual([
      expect.objectContaining({ id: mint.variantId, name: "Mint" }),
      expect.objectContaining({
        id: rose.variantId,
        name: "Rose",
        color: "#f7a8c8",
      }),
    ]);
  });

  test("matches letters beyond English ones in any case", async ({ ctx }) => {
    const category = await yarnCategory(ctx);
    const first = await add(
      ctx,
      yarn(category.id, { name: "Šljiva ČĆŽĐ", variantName: "Mint" }),
    );

    const second = await add(
      ctx,
      yarn(category.id, { name: "šljiva čćžđ", variantName: "Rose" }),
    );

    expect(second.itemId).toBe(first.itemId);
  });

  test("names its only variant too, when that has no name", async ({ ctx }) => {
    const category = await yarnCategory(ctx);
    const only = await add(ctx, yarn(category.id));

    const rose = await add(
      ctx,
      yarn(category.id, { variantName: "Rose", existingVariantName: " Mint " }),
    );

    expect((await getItem(ctx, only.itemId))!.variants).toEqual([
      expect.objectContaining({ id: only.variantId, name: "Mint" }),
      expect.objectContaining({ id: rose.variantId, name: "Rose" }),
    ]);
  });

  test("leaves a name it already has as it is", async ({ ctx }) => {
    const category = await yarnCategory(ctx);
    const mint = await add(ctx, yarn(category.id, { variantName: "Mint" }));

    await add(
      ctx,
      yarn(category.id, { variantName: "Rose", existingVariantName: "Moss" }),
    );

    expect((await getItem(ctx, mint.itemId))!.variants[0].name).toBe("Mint");
  });

  test("takes a variant name it already has", async ({ ctx }) => {
    const category = await yarnCategory(ctx);
    await add(ctx, yarn(category.id, { variantName: "Mint" }));

    await add(ctx, yarn(category.id, { variantName: "Mint" }));

    expect(await listed(ctx)).toEqual(["Cotton DK / Mint", "Cotton DK / Mint"]);
  });

  test("requires both names, saving nothing without them", async ({ ctx }) => {
    const category = await yarnCategory(ctx);
    await add(ctx, yarn(category.id));

    const result = await addToInventory(
      ctx,
      yarn(category.id, { variantName: " ", existingVariantName: "" }),
    );

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        variantName: "variant-name-required",
        existingVariantName: "variant-name-required",
      },
    });
    expect(await listed(ctx)).toEqual(["Cotton DK / "]);
  });

  test("never matches an archived one, nor one of another category", async ({
    ctx,
  }) => {
    const [category, other] = [
      await yarnCategory(ctx),
      await yarnCategory(ctx),
    ];
    const archived = await add(ctx, yarn(category.id));
    await archiveItem(ctx, archived.itemId);
    const elsewhere = await add(ctx, yarn(other.id));

    const added = await add(ctx, yarn(category.id));

    expect(added.itemId).not.toBe(archived.itemId);
    expect(added.itemId).not.toBe(elsewhere.itemId);
    expect((await getItem(ctx, archived.itemId))!.variants).toHaveLength(1);
  });

  test("of two with one name, takes the one the form was opened for", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const first = await add(ctx, yarn(category.id, { variantName: "Mint" }));
    const second = await add(
      ctx,
      yarn(category.id, { name: "Cotton", variantName: "Rose" }),
    );
    await updateItem(ctx, {
      id: second.itemId,
      name: "Cotton DK",
      unit: "skein",
    });
    const plum = yarn(category.id, { variantName: "Plum" });

    expect((await add(ctx, plum)).itemId).toBe(first.itemId);
    expect((await add(ctx, { ...plum, itemId: second.itemId })).itemId).toBe(
      second.itemId,
    );
    // Only while the name is still its own: another was typed over it.
    expect(
      (await add(ctx, { ...plum, name: "Merino", itemId: second.itemId }))
        .itemId,
    ).not.toBe(second.itemId);
  });

  test("refuses the one the form was opened for once it's archived or gone", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const { itemId, variantId } = await add(
      ctx,
      yarn(category.id, { variantName: "Mint" }),
    );
    const rose = yarn(category.id, { itemId, variantName: "Rose" });

    await archiveItem(ctx, itemId);
    expect(await addToInventory(ctx, rose)).toEqual({
      ok: false,
      error: "item-archived",
    });
    await deleteVariant(ctx, variantId, { withItem: true });
    expect(await addToInventory(ctx, rose)).toEqual({
      ok: false,
      error: "item-not-found",
    });
    expect(await listed(ctx)).toEqual([]);
  });
});

describe("the starting amount", () => {
  /** The history of a yarn added with `typed`, and its stock. */
  async function startingWith(ctx: StorageContext, typed: Partial<AddInput>) {
    const category = await yarnCategory(ctx);
    const { itemId, variantId } = await add(ctx, yarn(category.id, typed));
    const { onHand, averageUnitCost } = (await getItem(ctx, itemId))!
      .variants[0];
    const history = await listVariantTransactions(ctx, variantId);
    return {
      onHand,
      averageUnitCost,
      history: history.map(({ type, quantity, amount, date }) => ({
        type,
        quantity,
        amount,
        date,
      })),
    };
  }

  test.for([[""], [" "], ["0"], ["0,00"]])(
    "of %o records nothing",
    async ([quantity], { ctx }) => {
      expect(await startingWith(ctx, { quantity, totalPrice: "" })).toEqual({
        onHand: 0,
        averageUnitCost: null,
        history: [],
      });
    },
  );

  test("with a price is a purchase of that day", async ({ ctx }) => {
    expect(
      await startingWith(ctx, {
        quantity: "2,5",
        totalPrice: "10",
        date: "2026-12-24",
      }),
    ).toEqual({
      onHand: 2.5,
      averageUnitCost: 400,
      history: [
        { type: "purchase", quantity: 2.5, amount: 1000, date: "2026-12-24" },
      ],
    });
  });

  test("with a price of 0 is a purchase that was free", async ({ ctx }) => {
    expect(
      await startingWith(ctx, {
        quantity: "4",
        totalPrice: "0",
        date: "2026-12-24",
      }),
    ).toEqual({
      onHand: 4,
      averageUnitCost: 0,
      history: [
        { type: "purchase", quantity: 4, amount: 0, date: "2026-12-24" },
      ],
    });
  });

  test("without a price is an adjustment: nothing was bought", async ({
    ctx,
  }) => {
    expect(
      await startingWith(ctx, {
        quantity: "3",
        totalPrice: " ",
        date: "2026-12-24",
      }),
    ).toEqual({
      onHand: 3,
      averageUnitCost: null,
      history: [
        { type: "adjustment", quantity: 3, amount: null, date: "2026-12-24" },
      ],
    });
  });

  test.for([[""], ["0"]])(
    "of %o with a price is refused",
    async ([quantity], { ctx }) => {
      const category = await yarnCategory(ctx);

      const result = await addToInventory(
        ctx,
        yarn(category.id, { quantity, totalPrice: "10" }),
      );

      expect(result).toEqual({
        ok: false,
        fieldErrors: { quantity: "price-without-quantity" },
      });
      expect(await listed(ctx)).toEqual([]);
    },
  );

  test.for([
    ["of a new material", { quantity: "1", quantityGrams: "64" }, 1.64],
    ["without a full skein", { quantity: "", quantityGrams: "25" }, 0.25],
    ["over a skein", { quantity: "1", quantityGrams: "250" }, 3.5],
    ["of none", { quantity: "", quantityGrams: "0" }, 0],
  ] as const)(
    "takes full skeins and grams, %s",
    async ([, typed, onHand], { ctx }) => {
      const started = await startingWith(ctx, {
        gramsPerSkein: "100",
        ...typed,
      });

      expect(started.onHand).toBe(onHand);
    },
  );

  test("counts grams by the skein size of a material the maker has", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const { itemId } = await add(
      ctx,
      yarn(category.id, { variantName: "Mint", gramsPerSkein: "50" }),
    );

    await add(
      ctx,
      yarn(category.id, {
        itemId,
        variantName: "Rose",
        // The material's own applies.
        gramsPerSkein: "100",
        quantity: "1",
        quantityGrams: "25",
        totalPrice: "3",
      }),
    );

    const rose = (await getItem(ctx, itemId))!.variants[1];
    expect(rose).toMatchObject({ onHand: 1.5, averageUnitCost: 200 });
  });

  test("takes grams as they are when something else is refused", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);

    expect(
      await addToInventory(
        ctx,
        yarn(category.id, {
          name: "",
          gramsPerSkein: "100",
          quantityGrams: "64",
          totalPrice: "3",
        }),
      ),
    ).toEqual({ ok: false, fieldErrors: { name: "name-required" } });
  });

  test("refuses wrong grams, and any without grams per skein", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const typed = { quantity: "1", quantityGrams: "-5", totalPrice: "3" };

    expect(
      await addToInventory(
        ctx,
        yarn(category.id, { ...typed, gramsPerSkein: "100" }),
      ),
    ).toEqual({
      ok: false,
      fieldErrors: { quantityGrams: "invalid-skein-grams" },
    });
    expect(
      await addToInventory(
        ctx,
        yarn(category.id, { ...typed, quantityGrams: "5" }),
      ),
    ).toEqual({ ok: false, error: "skein-size-unknown" });
    expect(await listed(ctx)).toEqual([]);
  });

  test.for([
    [{ quantity: "-2" }, { quantity: "invalid-starting-quantity" }],
    [{ quantity: "some" }, { quantity: "invalid-starting-quantity" }],
    [{ quantity: "1.2345" }, { quantity: "invalid-starting-quantity" }],
    // Serbian for 1500: refused rather than read as one and a half.
    [
      { quantity: "1.500", typedIn: "sr-Latn" },
      { quantity: "invalid-starting-quantity" },
    ],
    [{ quantity: "2", totalPrice: "-1" }, { totalPrice: "invalid-price" }],
    [
      { quantity: "", totalPrice: "cheap" },
      { quantity: "price-without-quantity", totalPrice: "invalid-price" },
    ],
  ] as const)("refuses %o with %o", async ([typed, fieldErrors], { ctx }) => {
    const category = await yarnCategory(ctx);

    const result = await addToInventory(ctx, yarn(category.id, typed));

    expect(result).toEqual({ ok: false, fieldErrors });
    expect(await listed(ctx)).toEqual([]);
  });
});

describe("low stock alerts", () => {
  test("follow what was added", async ({ ctx }) => {
    const member = await addMember(ctx);
    const category = await yarnCategory(ctx);

    const low = await add(ctx, yarn(category.id, { name: "Low" }));
    await add(ctx, yarn(category.id, { name: "Plenty", quantity: "5" }));
    await add(
      ctx,
      yarn(category.id, {
        name: "None",
        lowStockThreshold: "0",
        quantity: "1",
      }),
    );

    const open = await listNotifications(member);
    expect(
      open.map((each) => each.kind === "low-stock" && each.variant.id),
    ).toEqual([low.variantId]);
  });
});

describe("refusals", () => {
  test("mark every wrong input at once, saving nothing", async ({ ctx }) => {
    const category = await yarnCategory(ctx);

    const result = await addToInventory(ctx, {
      categoryId: category.id,
      name: " ",
      color: " ",
      fieldValues: { [category.brand.id]: "Alize", [category.hook.id]: "big" },
      unit: "skein",
      gramsPerSkein: "fifty",
      metersPerSkein: "330",
      quantity: "lots",
      totalPrice: "cheap",
      lowStockThreshold: "a few",
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        name: "name-required",
        color: "color-required",
        [`field.${category.hook.id}`]: "invalid-number",
        gramsPerSkein: "invalid-grams-per-skein",
        quantity: "invalid-starting-quantity",
        totalPrice: "invalid-price",
        lowStockThreshold: "invalid-threshold",
      },
    });
    expect(await listed(ctx)).toEqual([]);
  });

  test("of one input keep the material the maker has as it was", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    await add(ctx, yarn(category.id));

    const result = await addToInventory(
      ctx,
      yarn(category.id, {
        variantName: "Rose",
        existingVariantName: "Mint",
        quantity: "3",
        color: "rose",
      }),
    );

    expect(result).toEqual({
      ok: false,
      fieldErrors: { color: "invalid-color" },
    });
    expect(await listed(ctx)).toEqual(["Cotton DK / "]);
  });

  test("ask for a category along with the rest", async ({ ctx }) => {
    expect(await addToInventory(ctx, yarn("", { name: "" }))).toEqual({
      ok: false,
      fieldErrors: { categoryId: "category-required", name: "name-required" },
    });
  });

  test.for([
    [{ name: "  " }, { fieldErrors: { name: "name-required" } }],
    [{ unit: "bucket" }, { error: "invalid-unit" }],
    [{ date: "soon" }, { error: "invalid-date" }],
    [{ categoryId: "yarn" }, { error: "category-not-found" }],
    [
      { gramsPerSkein: "-5" },
      { fieldErrors: { gramsPerSkein: "invalid-grams-per-skein" } },
    ],
    [
      { metersPerSkein: "lots" },
      { fieldErrors: { metersPerSkein: "invalid-meters-per-skein" } },
    ],
    [{ color: "" }, { fieldErrors: { color: "color-required" } }],
    [{ color: "Juniper" }, { fieldErrors: { color: "invalid-color" } }],
    [{ color: "#3e6b5" }, { fieldErrors: { color: "invalid-color" } }],
    [{ color: "#3e6b5a;top:0" }, { fieldErrors: { color: "invalid-color" } }],
    [
      { lowStockThreshold: "-1" },
      { fieldErrors: { lowStockThreshold: "invalid-threshold" } },
    ],
  ] as const)("answer %o with %o", async ([typed, refusal], { ctx }) => {
    const category = await yarnCategory(ctx);

    const result = await addToInventory(ctx, yarn(category.id, typed));

    expect(result).toEqual({ ok: false, ...refusal });
    expect(await listed(ctx)).toEqual([]);
  });

  test("keep an archived category as it is", async ({ ctx }) => {
    const category = await yarnCategory(ctx);
    const { itemId } = await add(
      ctx,
      yarn(category.id, { variantName: "Mint" }),
    );
    await archiveCategory(ctx, category.id);

    for (const name of ["Merino", "Cotton DK"]) {
      expect(
        await addToInventory(
          ctx,
          yarn(category.id, { name, variantName: "Rose" }),
        ),
      ).toEqual({ ok: false, error: "category-archived" });
    }
    expect((await getItem(ctx, itemId))!.variants).toHaveLength(1);
  });

  test("keep other workspaces' categories and materials apart", async ({
    ctx,
  }) => {
    const other = await createWorkspace();
    const theirs = await yarnCategory(other);
    const { itemId } = await add(
      other,
      yarn(theirs.id, { variantName: "Mint" }),
    );
    const mine = await yarnCategory(ctx);
    const rose = { itemId, variantName: "Rose" };

    expect(await addToInventory(ctx, yarn(theirs.id, rose))).toEqual({
      ok: false,
      error: "category-not-found",
    });
    expect(await addToInventory(ctx, yarn(mine.id, rose))).toEqual({
      ok: false,
      error: "item-not-found",
    });
    // The same name is a material of my own.
    expect(
      (await add(ctx, yarn(mine.id, { variantName: "Rose" }))).itemId,
    ).not.toBe(itemId);
    expect(await listed(other)).toEqual(["Cotton DK / Mint"]);
  });
});

describe("a new material", () => {
  test("has a skein size only when counted in skeins", async ({ ctx }) => {
    const category = await yarnCategory(ctx);

    const { itemId } = await add(
      ctx,
      yarn(category.id, {
        unit: "gram",
        gramsPerSkein: "100",
        metersPerSkein: "200",
      }),
    );

    expect(await getItem(ctx, itemId)).toMatchObject({
      unit: "gram",
      gramsPerSkein: null,
      metersPerSkein: null,
    });
  });

  test("sent twice at once is added once, with two variants", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const send = (variantName: string) =>
      add(ctx, yarn(category.id, { variantName }));

    const [mint, rose] = await Promise.all([send("Mint"), send("Rose")]);

    expect(mint.itemId).toBe(rose.itemId);
  });
});

describe("itemsToAddTo", () => {
  test("lists active materials of active categories, with their variants", async ({
    ctx,
  }) => {
    const category = await yarnCategory(ctx);
    const plain = await add(
      ctx,
      yarn(category.id, { name: "Merino", unit: "gram" }),
    );
    const mint = await add(
      ctx,
      yarn(category.id, { variantName: "Mint", gramsPerSkein: "50" }),
    );
    const rose = await add(ctx, yarn(category.id, { variantName: "Rose" }));
    await archiveVariant(ctx, rose.variantId);
    const archived = await add(ctx, yarn(category.id, { name: "Old wool" }));
    await archiveItem(ctx, archived.itemId);
    const putAway = await yarnCategory(ctx);
    await add(ctx, yarn(putAway.id));
    await archiveCategory(ctx, putAway.id);
    const other = await createWorkspace();
    await add(other, yarn((await yarnCategory(other)).id));

    expect(await itemsToAddTo(ctx)).toEqual([
      {
        id: mint.itemId,
        categoryId: category.id,
        name: "Cotton DK",
        unit: "skein",
        gramsPerSkein: 50,
        metersPerSkein: null,
        variants: [{ id: mint.variantId, name: "Mint" }],
      },
      {
        id: plain.itemId,
        categoryId: category.id,
        name: "Merino",
        unit: "gram",
        gramsPerSkein: null,
        metersPerSkein: null,
        variants: [{ id: plain.variantId, name: "" }],
      },
    ]);
  });
});
