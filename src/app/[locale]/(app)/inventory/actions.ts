"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { byFormRow, inputsRefusal, type Refusable } from "@/lib/sent-values";
import type {
  PreparedUpload,
  Upload,
  UploadRequest,
} from "@/server/files/files";
import { addToInventory } from "@/server/inventory/adding";
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  restoreCategory,
  updateCategory,
} from "@/server/inventory/categories";
import { archiveItem, updateItem } from "@/server/inventory/items";
import { preparePhotoUpload } from "@/server/inventory/photos";
import {
  archiveVariant,
  deleteVariant,
  restoreVariant,
  setLowStockThreshold,
  updateVariant,
} from "@/server/inventory/variants";
import {
  deleteTransaction,
  recordAdjustment,
  recordCount,
  recordPurchase,
  recordPurchases,
  updateTransaction,
} from "@/server/ledger/transactions";
import type { FieldErrors, Result } from "@/server/result";
import {
  requireStorageContext,
  requireUser,
  requireWorkspaceContext,
} from "@/server/session";
import { leaveToast } from "@/server/toast";

import type { InventoryError } from "./errors";

// The inventory's server actions: each checks the session, calls the
// inventory module and reports its refusal, if any, as error codes the form
// shows (messages in `Inventory.errors`): one for the whole form, and one
// for each refused input, keyed by the name it is sent under. Every action
// is reachable by a direct POST, so nothing here trusts the form beyond what
// the module checks.

export type FormState = Refusable & {
  error: InventoryError | null;
  /** Why each refused input was refused, by the name it is sent under. */
  fieldErrors?: FieldErrors<InventoryError>;
  saved?: boolean;
};

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** The `field.<id>` inputs of a form: field values by field id. */
function fieldValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of form.entries()) {
    if (name.startsWith("field.")) values[name.slice(6)] = String(value);
  }
  return values;
}

/**
 * The photo a form names once the browser has uploaded it (see `withPhoto`),
 * as `photoKey` and `photoName`.
 */
function uploadedPhoto(form: FormData): Upload | undefined {
  const key = text(form, "photoKey");
  return key ? { key, name: text(form, "photoName") } : undefined;
}

/**
 * The category form's field rows, sent as parallel lists. New rows left
 * blank are dropped: the form starts with one. `rows` holds the form's row
 * of each field kept.
 */
function categoryFields(form: FormData) {
  const ids = form.getAll("fieldId").map(String);
  const names = form.getAll("fieldName").map(String);
  const kinds = form.getAll("fieldKind").map(String);
  const kept = names
    .map((name, row) => ({
      row,
      field: { id: ids[row] || undefined, name, kind: kinds[row] ?? "" },
    }))
    .filter(({ field }) => field.id || field.name.trim());
  return {
    fields: kept.map(({ field }) => field),
    rows: kept.map(({ row }) => row),
  };
}

/**
 * The form state of a refusal: the form's error and its inputs', with what
 * the form sent.
 */
function refused(
  result: { error?: InventoryError; fieldErrors?: FieldErrors<InventoryError> },
  form: FormData,
): FormState {
  return inputsRefusal(result, form);
}

function failed(
  result: Result<unknown, InventoryError>,
  form: FormData,
): FormState | null {
  return result.ok ? null : refused(result, form);
}

// ── Categories ────────────────────────────────────────────────────────────────

export async function createCategoryAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const { locale } = await requireUser();
  const { fields, rows } = categoryFields(form);
  const result = await createCategory(ctx, {
    name: text(form, "name"),
    fields,
    defaultLowStockThreshold: text(form, "defaultLowStockThreshold"),
    typedIn: locale,
  });
  if (!result.ok) {
    return refused(
      {
        ...result,
        fieldErrors: byFormRow(result.fieldErrors, "fieldName", rows),
      },
      form,
    );
  }
  redirect("/inventory/categories");
}

export async function updateCategoryAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const { locale } = await requireUser();
  const { fields, rows } = categoryFields(form);
  const result = await updateCategory(ctx, {
    id: text(form, "id"),
    name: text(form, "name"),
    fields,
    defaultLowStockThreshold: text(form, "defaultLowStockThreshold"),
    typedIn: locale,
  });
  if (!result.ok) {
    return refused(
      {
        ...result,
        fieldErrors: byFormRow(result.fieldErrors, "fieldName", rows),
      },
      form,
    );
  }
  // Low-stock alerts may follow a new default threshold: the bell too.
  refresh();
  redirect("/inventory/categories");
}

/** Archive, restore or delete (`intent`) the category `id`. */
export async function categoryLifecycleAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  const id = text(form, "id");
  const intent = text(form, "intent");
  if (intent === "delete") {
    const result = await deleteCategory(ctx, id);
    if (!result.ok) return refused(result, form);
    // Its variants' alerts go with it: the bell too.
    refresh();
    redirect("/inventory/categories");
  }
  const result =
    intent === "restore"
      ? await restoreCategory(ctx, id)
      : await archiveCategory(ctx, id);
  refresh();
  return failed(result, form) ?? { error: null };
}

// ── Adding ────────────────────────────────────────────────────────────────────

/**
 * Where the browser uploads `file` to be a variant's photo, or why it can't.
 * The form that adds or edits the variant is sent once it has.
 */
export async function prepareVariantPhotoUploadAction(
  file: UploadRequest,
): Promise<Result<PreparedUpload, InventoryError>> {
  const ctx = await requireStorageContext();
  return preparePhotoUpload(ctx, {
    name: String(file?.name ?? ""),
    contentType: String(file?.contentType ?? ""),
    size: Number(file?.size),
  });
}

/** Adds a variant, to a new item or to one the maker has. */
export async function addToInventoryAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  const { locale } = await requireUser();
  const result = await addToInventory(ctx, {
    categoryId: text(form, "categoryId"),
    itemId: text(form, "itemId"),
    name: text(form, "name"),
    variantName: text(form, "variantName"),
    existingVariantName: text(form, "existingVariantName"),
    color: text(form, "color"),
    photo: uploadedPhoto(form),
    fieldValues: fieldValues(form),
    unit: text(form, "unit"),
    gramsPerSkein: text(form, "gramsPerSkein"),
    metersPerSkein: text(form, "metersPerSkein"),
    quantity: text(form, "quantity"),
    quantityGrams: text(form, "quantityGrams"),
    totalPrice: text(form, "totalPrice"),
    date: text(form, "date"),
    lowStockThreshold: text(form, "lowStockThreshold"),
    notes: text(form, "notes"),
    typedIn: locale,
  });
  // Refused too: a material may have been added, named or archived since the
  // form was opened, and it asks by those. Added, it may start out low,
  // raising an alert: the bell follows.
  refresh();
  if (!result.ok) return refused(result, form);
  await leaveToast("saved");
  redirect("/inventory");
}

// ── Items ─────────────────────────────────────────────────────────────────────

export async function updateItemAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const result = await updateItem(ctx, {
    id: text(form, "id"),
    name: text(form, "name"),
    unit: text(form, "unit"),
    gramsPerSkein: text(form, "gramsPerSkein"),
    metersPerSkein: text(form, "metersPerSkein"),
  });
  if (!result.ok) return refused(result, form);
  refresh();
  await leaveToast("saved");
  return { error: null, saved: true };
}

/** Archives the item `id` with all its variants. */
export async function archiveItemAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const result = await archiveItem(ctx, text(form, "id"));
  refresh();
  return failed(result, form) ?? { error: null };
}

// ── Variants ──────────────────────────────────────────────────────────────────

export async function updateVariantAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  const result = await updateVariant(ctx, {
    id: text(form, "id"),
    name: text(form, "name"),
    color: text(form, "color"),
    photo:
      uploadedPhoto(form) ??
      (text(form, "removePhoto") === "1" ? null : undefined),
    fieldValues: fieldValues(form),
    notes: form.get("notes")?.toString(),
  });
  if (!result.ok) return refused(result, form);
  refresh();
  await leaveToast("saved");
  return { error: null, saved: true };
}

/** Sets the low-stock threshold of variant `id`: blank for the category's. */
export async function setLowStockThresholdAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const { locale } = await requireUser();
  const result = await setLowStockThreshold(ctx, {
    id: text(form, "id"),
    threshold: text(form, "threshold"),
    typedIn: locale,
  });
  if (!result.ok) return refused(result, form);
  refresh();
  return { error: null, saved: true };
}

/**
 * Archive, restore or delete (`intent`) the variant `id`. `withItem` says
 * the maker was told that its item goes with it, as its last active variant.
 */
export async function variantLifecycleAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  const id = text(form, "id");
  const intent = text(form, "intent");
  const withItem = text(form, "withItem") === "1";
  const result =
    intent === "delete"
      ? await deleteVariant(ctx, id, { withItem })
      : intent === "restore"
        ? await restoreVariant(ctx, id)
        : await archiveVariant(ctx, id, { withItem });
  // Refused too: what it asks may no longer be right. Its alerts go with
  // it: the bell too.
  refresh();
  if (!result.ok) return refused(result, form);
  if (intent !== "delete") return { error: null };
  await leaveToast("removed");
  redirect("/inventory");
}

// ── Stock ─────────────────────────────────────────────────────────────────────

/**
 * The stock change the form enters, with numbers as typed in the user's
 * language. An adjustment picks a `direction` (add or remove) and enters
 * the amount without a sign: phone number pads often lack a minus. An
 * amount typed with a sign anyway is given a second one, so it is refused
 * rather than turned around. (Counting enters the new total: see
 * `recordStockAction`.)
 */
async function stockChange(form: FormData) {
  const { locale } = await requireUser();
  const direction = text(form, "direction");
  const change = (name: string) => {
    const typed = text(form, name).trim();
    if (!typed || (direction !== "add" && direction !== "remove")) return typed;
    const signed = /^[+-]/.test(typed);
    return signed || direction === "remove" ? `-${typed}` : typed;
  };
  return {
    quantity: change("quantity"),
    quantityGrams: change("quantityGrams"),
    totalPrice: text(form, "totalPrice"),
    date: text(form, "date"),
    note: text(form, "note"),
    typedIn: locale,
  };
}

/** Records a purchase (restock) or an adjustment (`type`) of variant `variantId`. */
export async function recordStockAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const input = {
    variantId: text(form, "variantId"),
    ...(await stockChange(form)),
  };
  const adjustment = text(form, "type") === "adjustment";
  const result =
    adjustment && text(form, "direction") === "count"
      ? await recordCount(ctx, {
          ...input,
          counted: text(form, "counted"),
          countedGrams: text(form, "countedGrams"),
        })
      : adjustment
        ? await recordAdjustment(ctx, input)
        : await recordPurchase(ctx, input);
  if (!result.ok) return refused(result, form);
  refresh();
  return { error: null, saved: true };
}

/**
 * Records everything bought on one `date`: how much of each variant, sent as
 * `quantity.<variantId>`, and what it cost, as `totalPrice.<variantId>`.
 */
export async function restockAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const { locale } = await requireUser();
  const result = await recordPurchases(ctx, {
    date: text(form, "date"),
    typedIn: locale,
    rows: [...form.keys()]
      .filter((name) => name.startsWith("quantity."))
      .map((name) => name.slice("quantity.".length))
      .map((variantId) => ({
        variantId,
        quantity: text(form, `quantity.${variantId}`),
        totalPrice: text(form, `totalPrice.${variantId}`),
      })),
  });
  // Refused, the page stays as it is: a variant archived meanwhile keeps its
  // row, to say so.
  if (!result.ok) return refused(result, form);
  // Low-stock alerts may be resolved: the bell too.
  refresh();
  await leaveToast("saved");
  redirect("/inventory");
}

export async function updateTransactionAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const result = await updateTransaction(ctx, {
    id: text(form, "id"),
    ...(await stockChange(form)),
  });
  if (!result.ok) return refused(result, form);
  refresh();
  return { error: null, saved: true };
}

export async function deleteTransactionAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const result = await deleteTransaction(ctx, text(form, "id"));
  if (!result.ok) return refused(result, form);
  refresh();
  return { error: null, saved: true };
}
