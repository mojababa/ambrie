"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { isBlankLink } from "@/lib/pattern-links";
import { patternTexts } from "@/lib/patterns";
import {
  byFormRow,
  inputsRefusal,
  refusal,
  type Refusable,
} from "@/lib/sent-values";
import type {
  PreparedUpload,
  Upload,
  UploadRequest,
} from "@/server/files/files";
import {
  attachUpload,
  prepareAttachmentUpload,
  removeAttachment,
  setCover,
} from "@/server/patterns/attachments";
import { copyPattern } from "@/server/patterns/copy";
import {
  addPart,
  addRow,
  deletePart,
  deleteRow,
  duplicatePart,
  duplicateRow,
  movePart,
  moveRow,
  updatePart,
  updateRow,
} from "@/server/patterns/instructions";
import {
  addMaterialSlot,
  deleteMaterialSlot,
  moveMaterialSlot,
  updateMaterialSlot,
} from "@/server/patterns/materials";
import {
  archivePattern,
  createPattern,
  deletePattern,
  restorePattern,
  setPatternTested,
  updatePatternDetails,
  updatePatternLinks,
  updatePatternTexts,
  type PatternLink,
} from "@/server/patterns/patterns";
import type { FieldErrors, Result } from "@/server/result";
import {
  requireStorageContext,
  requireUser,
  requireWorkspaceContext,
} from "@/server/session";
import { leaveToast } from "@/server/toast";

import type { PatternError } from "./errors";

// The patterns' server actions: each checks the session, calls the patterns
// module and reports its refusal, if any, as error codes the form shows
// (messages in `Patterns.errors`): one for the whole form, and, from the
// pattern, material, part and row forms, one for each refused input, keyed
// by the name it is sent under (a link's address by its row,
// `linkUrl.<row>`). Every action is reachable by a direct POST, so nothing
// here trusts the form beyond what the module checks.

export type FormState = Refusable & {
  error: PatternError | null;
  /** Why each refused input was refused, by the name it is sent under. */
  fieldErrors?: FieldErrors<PatternError>;
  /** Whether it was saved, for a form that closes then. */
  saved?: boolean;
};

/** The part form's state: once a part is added, with its id. */
export type PartFormState = FormState & { added?: string };

/** The links form's state: once saved, with the links as they were saved. */
export type LinksFormState = FormState & { links?: PatternLink[] };

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** A pattern's name, difficulty and hours as the patterns module takes them. */
async function detailsInput(form: FormData) {
  const { locale } = await requireUser();
  return {
    name: text(form, "name"),
    difficulty: text(form, "difficulty"),
    estimatedHours: text(form, "estimatedHours"),
    typedIn: locale,
  };
}

/**
 * A pattern's links as the patterns module takes them. They are sent as
 * parallel `linkUrl` and `linkLabel` lists in display order; rows left
 * blank are dropped, as the form starts with one. `rows` holds the form's
 * row of each link kept.
 */
function linksInput(form: FormData) {
  const labels = form.getAll("linkLabel").map(String);
  const kept = form
    .getAll("linkUrl")
    .map((url, row) => ({
      row,
      link: { url: String(url), label: labels[row] ?? "" },
    }))
    .filter(({ link }) => !isBlankLink(link));
  return {
    links: kept.map(({ link }) => link),
    rows: kept.map(({ row }) => row),
  };
}

/**
 * The state of the links form once refused: a link's address keyed by the
 * form's row, as the form lists them.
 */
function linksRefusal(
  result: { error?: PatternError; fieldErrors?: FieldErrors<PatternError> },
  rows: number[],
  form: FormData,
): FormState {
  return inputsRefusal(
    { ...result, fieldErrors: byFormRow(result.fieldErrors, "linkUrl", rows) },
    form,
  );
}

/** Adds a pattern by its name, and leads to its edit page for the rest. */
export async function createPatternAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const result = await createPattern(ctx, { name: text(form, "name") });
  if (!result.ok) return inputsRefusal(result, form);
  await leaveToast("saved");
  redirect(`/patterns/${result.value.id}/edit`);
}

/** Makes a copy of the pattern `id`, and leads to its edit page. */
export async function copyPatternAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  const { locale } = await requireUser();
  const result = await copyPattern(ctx, { id: text(form, "id"), locale });
  if (!result.ok) return refusal(result.error, form);
  await leaveToast("saved");
  redirect(`/patterns/${result.value.id}/edit`);
}

// Each of the edit page's forms saves alone, and stays on the page.

/** Changes the name, difficulty and hours of the pattern `id`. */
export async function updatePatternDetailsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const result = await updatePatternDetails(ctx, {
    id: text(form, "id"),
    ...(await detailsInput(form)),
  });
  if (!result.ok) return inputsRefusal(result, form);
  refresh();
  await leaveToast("saved");
  return { error: null, saved: true };
}

/** Changes the free texts sent, each under its name, of the pattern `id`. */
export async function updatePatternTextsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const sent = patternTexts.filter((name) => form.has(name));
  const result = await updatePatternTexts(ctx, {
    id: text(form, "id"),
    ...Object.fromEntries(sent.map((name) => [name, text(form, name)])),
  });
  if (!result.ok) return refusal(result.error, form);
  refresh();
  await leaveToast("saved");
  return { error: null };
}

/** Replaces the links of the pattern `id`. */
export async function updatePatternLinksAction(
  _previous: LinksFormState,
  form: FormData,
): Promise<LinksFormState> {
  const ctx = await requireWorkspaceContext();
  const { links, rows } = linksInput(form);
  const result = await updatePatternLinks(ctx, {
    id: text(form, "id"),
    links,
  });
  if (!result.ok) return linksRefusal(result, rows, form);
  refresh();
  await leaveToast("saved");
  return { error: null, links: result.value };
}

/** Marks the pattern `id` Tested when `tested` is "1", or else not. */
export async function setPatternTestedAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  return settled(
    await setPatternTested(ctx, {
      id: text(form, "id"),
      tested: text(form, "tested") === "1",
    }),
    form,
  );
}

// ── Instructions ──────────────────────────────────────────────────────────────

/**
 * The form's state once the module's `result` is in: refreshing on
 * success, or with what `form`, if any, sent when it was refused.
 */
function settled(
  result: Result<unknown, PatternError, PatternError>,
  form?: FormData,
): FormState {
  if (!result.ok) {
    return form
      ? inputsRefusal(result, form)
      : { error: result.error ?? null, fieldErrors: result.fieldErrors };
  }
  refresh();
  return { error: null };
}

const partInput = (form: FormData) => ({
  name: text(form, "name"),
  repeatCount: text(form, "repeatCount"),
});

const rowInput = (form: FormData) => ({
  instruction: text(form, "instruction"),
  stitchCount: text(form, "stitchCount"),
  note: text(form, "note"),
});

export async function addPartAction(
  _previous: PartFormState,
  form: FormData,
): Promise<PartFormState> {
  const ctx = await requireWorkspaceContext();
  const patternId = text(form, "patternId");
  const result = await addPart(ctx, { patternId, ...partInput(form) });
  return {
    ...settled(result, form),
    added: result.ok ? result.value.id : undefined,
  };
}

export async function updatePartAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const id = text(form, "id");
  return settled(await updatePart(ctx, { id, ...partInput(form) }), form);
}

export async function addRowAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const partId = text(form, "partId");
  return settled(await addRow(ctx, { partId, ...rowInput(form) }), form);
}

export async function updateRowAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const id = text(form, "id");
  return settled(await updateRow(ctx, { id, ...rowInput(form) }), form);
}

/**
 * Moves (to place `to`, counted from 1), duplicates or deletes (`intent`)
 * the part or row (`of`) `id`.
 */
export async function arrangeInstructionsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const id = text(form, "id");
  const ofPart = text(form, "of") === "part";
  switch (text(form, "intent")) {
    case "move": {
      const move = { id, to: Number(text(form, "to")) || 1 };
      return settled(
        await (ofPart ? movePart(ctx, move) : moveRow(ctx, move)),
        form,
      );
    }
    case "duplicate":
      return settled(
        await (ofPart ? duplicatePart(ctx, id) : duplicateRow(ctx, id)),
        form,
      );
    case "delete":
      return settled(
        await (ofPart ? deletePart(ctx, id) : deleteRow(ctx, id)),
        form,
      );
    default:
      return { error: null };
  }
}

// ── Materials ─────────────────────────────────────────────────────────────────

async function materialSlotInput(form: FormData) {
  const { locale } = await requireUser();
  return {
    label: text(form, "label"),
    categoryId: text(form, "categoryId"),
    description: text(form, "description"),
    quantity: text(form, "quantity"),
    unit: text(form, "unit"),
    suggestedItemId: text(form, "suggestedItemId"),
    suggestedVariantId: text(form, "suggestedVariantId"),
    typedIn: locale,
  };
}

export async function addMaterialSlotAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const patternId = text(form, "patternId");
  return settled(
    await addMaterialSlot(ctx, {
      patternId,
      ...(await materialSlotInput(form)),
    }),
    form,
  );
}

export async function updateMaterialSlotAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const id = text(form, "id");
  return settled(
    await updateMaterialSlot(ctx, { id, ...(await materialSlotInput(form)) }),
    form,
  );
}

/** Moves (to place `to`, counted from 1) or deletes (`intent`) the slot `id`. */
export async function arrangeMaterialSlotsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const id = text(form, "id");
  switch (text(form, "intent")) {
    case "move":
      return settled(
        await moveMaterialSlot(ctx, { id, to: Number(text(form, "to")) || 1 }),
        form,
      );
    case "delete":
      return settled(await deleteMaterialSlot(ctx, id), form);
    default:
      return { error: null };
  }
}

// ── Attachments ───────────────────────────────────────────────────────────────

/**
 * Where the browser uploads `file` to attach to the pattern `patternId`,
 * or why it can't. Once uploaded, `attachUploadAction` attaches it.
 */
export async function prepareAttachmentUploadAction(
  patternId: string,
  file: UploadRequest,
): Promise<Result<PreparedUpload, PatternError>> {
  const ctx = await requireStorageContext();
  return prepareAttachmentUpload(ctx, String(patternId), {
    name: String(file?.name ?? ""),
    contentType: String(file?.contentType ?? ""),
    size: Number(file?.size),
  });
}

/** Attaches the file uploaded to `upload.key` to the pattern `patternId`. */
export async function attachUploadAction(
  patternId: string,
  upload: Upload,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  return settled(
    await attachUpload(ctx, String(patternId), {
      key: String(upload?.key ?? ""),
      name: String(upload?.name ?? ""),
    }),
  );
}

/** Makes the attachment `id` its pattern's cover, or removes it (`intent`). */
export async function attachmentAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireStorageContext();
  const id = text(form, "id");
  switch (text(form, "intent")) {
    case "cover":
      return settled(await setCover(ctx, id), form);
    case "remove":
      return settled(await removeAttachment(ctx, id), form);
    default:
      return { error: null };
  }
}

/** Archive, restore or delete (`intent`) the pattern `id`. */
export async function patternLifecycleAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  const id = text(form, "id");
  const intent = text(form, "intent");
  if (intent === "delete") {
    const result = await deletePattern(await requireStorageContext(), id);
    if (!result.ok) return refusal(result.error, form);
    await leaveToast("removed");
    redirect("/patterns");
  }
  const result =
    intent === "restore"
      ? await restorePattern(ctx, id)
      : await archivePattern(ctx, id);
  if (!result.ok) return refusal(result.error, form);
  redirect(`/patterns/${id}`);
}
