import { describe, expect } from "vitest";

import { createWorkspace, test } from "@tests/integration/fixtures";
import { createItem } from "@tests/integration/inventory";
import type { WorkspaceContext } from "@/server/context";

import { createCategory, getCategory } from "./categories";
import { getItem, updateItem } from "./items";

async function yarnCategory(ctx: WorkspaceContext) {
  const created = await createCategory(ctx, {
    name: "Yarn",
    fields: [
      { name: "Brand", kind: "text" },
      { name: "Weight (g)", kind: "number" },
    ],
  });
  if (!created.ok) throw new Error(created.error);
  const category = await getCategory(ctx, created.value.id);
  const [brand, weight] = category!.fields;
  return { id: created.value.id, brand, weight };
}

describe("updateItem", () => {
  test("changes its name, unit and skein size", async ({ ctx }) => {
    const yarn = await yarnCategory(ctx);
    const created = await createItem(ctx, {
      categoryId: yarn.id,
      name: "Cotton",
      color: "#ffffff",
      unit: "gram",
    });
    if (!created.ok) throw new Error(created.error);

    const result = await updateItem(ctx, {
      id: created.value.id,
      name: "Cotton Gold",
      unit: "skein",
      gramsPerSkein: "50",
      metersPerSkein: "",
    });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getItem(ctx, created.value.id)).toMatchObject({
      name: "Cotton Gold",
      unit: "skein",
      gramsPerSkein: 50,
      metersPerSkein: null,
    });
  });

  test("refuses another workspace's item", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await createItem(other, {
      categoryId: (await yarnCategory(other)).id,
      name: "Cotton",
      color: "#ffffff",
      unit: "skein",
    });
    if (!theirs.ok) throw new Error(theirs.error);

    const result = await updateItem(ctx, {
      id: theirs.value.id,
      name: "Mine now",
      unit: "skein",
    });

    expect(result).toEqual({ ok: false, error: "not-found" });
    expect(await getItem(other, theirs.value.id)).toMatchObject({
      name: "Cotton",
    });
  });

  test("finds nothing for an id that isn't one", async ({ ctx }) => {
    expect(await getItem(ctx, "not-an-id")).toBeUndefined();
  });
});
