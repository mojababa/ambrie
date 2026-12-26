import type { WorkspaceContext } from "@/server/context";
import { addToInventory, type AddInput } from "@/server/inventory/adding";
import { getItem } from "@/server/inventory/items";
import { ok, type Result } from "@/server/result";

import { fileStore } from "./fixtures";

// Something in the inventory, for tests about something else to use. Both go
// through `addToInventory`, which has tests of its own.

type AddedOr<T> = Result<T, string, string>;

/** Adds an item with one variant, unnamed unless `variantName` is given. */
export async function createItem(
  ctx: WorkspaceContext,
  input: AddInput,
): Promise<AddedOr<{ id: string; variantId: string }>> {
  const added = await addToInventory({ ...ctx, files: fileStore }, input);
  if (!added.ok) return added;
  const { itemId, variantId } = added.value;
  return ok({ id: itemId, variantId });
}

/**
 * Adds a variant to an item. If the only one it has is unnamed, that one
 * is named "First", as adding another asks for its name too.
 */
export async function addVariant(
  ctx: WorkspaceContext,
  input: Pick<AddInput, "color" | "fieldValues"> & {
    itemId: string;
    name: string;
  },
): Promise<AddedOr<{ id: string }>> {
  const item = await getItem(ctx, input.itemId);
  if (!item) throw new Error("No such item");
  const added = await addToInventory(
    { ...ctx, files: fileStore },
    {
      categoryId: item.category.id,
      itemId: item.id,
      name: item.name,
      unit: item.unit,
      variantName: input.name,
      existingVariantName: "First",
      color: input.color,
      fieldValues: input.fieldValues,
    },
  );
  return added.ok ? ok({ id: added.value.variantId }) : added;
}
