import { describe, expect } from "vitest";

import {
  addMember,
  createWorkspace,
  fileStore,
  putFile,
  recordHistory,
  test,
} from "@tests/integration/fixtures";
import { deleteAccount } from "@/server/accounts/deletion";
import {
  fileDownloadUrl,
  type StorageContext,
  type Upload,
} from "@/server/files/files";

import { addToInventory, type AddInput } from "./adding";
import { browseInventory } from "./browse";
import { createCategory, deleteCategory } from "./categories";
import { deleteItem } from "./items";
import { preparePhotoUpload } from "./photos";
import {
  archiveVariant,
  deleteVariant,
  getVariant,
  updateVariant,
} from "./variants";

// A variant's photo: at most one, saved together with the rest of its form.

async function yarnCategory(ctx: StorageContext) {
  const created = await createCategory(ctx, { name: "Yarn", fields: [] });
  if (!created.ok) throw new Error(JSON.stringify(created));
  return created.value.id;
}

/** Uploads a photo named `name`, as the browser does before the form is sent. */
async function uploadPhoto(ctx: StorageContext, name: string): Promise<Upload> {
  const body = `jpeg bytes of ${name}`;
  const prepared = await preparePhotoUpload(ctx, {
    name,
    contentType: "image/jpeg",
    size: body.length,
  });
  if (!prepared.ok) throw new Error(prepared.error);
  await putFile(prepared.value, body);
  return { key: prepared.value.key, name };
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

/** Whether the upload's bytes are still stored. */
const isStored = async ({ key }: Upload) =>
  (await fileStore.stat(key)) !== undefined;

/** Whether the workspace can still open the file `fileId`. */
const opens = async (ctx: StorageContext, fileId: string) =>
  (await fileDownloadUrl(await addMember(ctx), fileId, { download: false })) !==
  undefined;

const photoOf = async (ctx: StorageContext, variantId: string) =>
  (await getVariant(ctx, variantId))!.variant.photoId;

/** A yarn with a photo, and what editing it sends unchanged. */
async function yarnWithPhoto(ctx: StorageContext) {
  const categoryId = await yarnCategory(ctx);
  const photo = await uploadPhoto(ctx, "Mint.jpg");
  const added = await addToInventory(ctx, yarn(categoryId, { photo }));
  if (!added.ok) throw new Error(JSON.stringify(added));
  const { itemId, variantId } = added.value;
  return {
    categoryId,
    itemId,
    variantId,
    photo,
    photoId: (await photoOf(ctx, variantId))!,
    edit: { id: variantId, name: "", color: "#6fd3a0", fieldValues: {} },
  };
}

describe("adding with a photo", () => {
  test("shows it on the variant's page and in the inventory", async ({
    ctx,
  }) => {
    const categoryId = await yarnCategory(ctx);
    const added = await addToInventory(
      ctx,
      yarn(categoryId, { photo: await uploadPhoto(ctx, "Mint.jpg") }),
    );
    if (!added.ok) throw new Error(JSON.stringify(added));

    const photoId = await photoOf(ctx, added.value.variantId);
    expect(await opens(ctx, photoId!)).toBe(true);
    const [listed] = await browseInventory(ctx);
    expect(listed.photoId).toBe(photoId);
    expect(listed.color).toBe("#6fd3a0");
  });

  test("a variant added without one has none", async ({ ctx }) => {
    const added = await addToInventory(ctx, yarn(await yarnCategory(ctx)));
    if (!added.ok) throw new Error(JSON.stringify(added));

    expect(await photoOf(ctx, added.value.variantId)).toBeNull();
    expect((await browseInventory(ctx))[0].photoId).toBeNull();
  });

  test("a photo that never arrived is refused with the other wrong inputs, and nothing is saved", async ({
    ctx,
  }) => {
    const categoryId = await yarnCategory(ctx);
    const lost = await preparePhotoUpload(ctx, {
      name: "Mint.jpg",
      contentType: "image/jpeg",
      size: 10,
    });
    if (!lost.ok) throw new Error(lost.error);

    expect(
      await addToInventory(
        ctx,
        yarn(categoryId, {
          color: "",
          photo: { key: lost.value.key, name: "Mint.jpg" },
        }),
      ),
    ).toEqual({
      ok: false,
      fieldErrors: { color: "color-required", photo: "upload-missing" },
    });
    expect(await browseInventory(ctx)).toEqual([]);
  });

  test("a form refused for something else can send the same photo again", async ({
    ctx,
  }) => {
    const categoryId = await yarnCategory(ctx);
    const photo = await uploadPhoto(ctx, "Mint.jpg");

    const refused = await addToInventory(
      ctx,
      yarn(categoryId, { name: "", photo }),
    );
    expect(refused).toEqual({
      ok: false,
      fieldErrors: { name: "name-required" },
    });

    const added = await addToInventory(ctx, yarn(categoryId, { photo }));
    if (!added.ok) throw new Error(JSON.stringify(added));
    expect(await photoOf(ctx, added.value.variantId)).not.toBeNull();
  });

  test("one photo can't become two variants'", async ({ ctx }) => {
    const categoryId = await yarnCategory(ctx);
    const photo = await uploadPhoto(ctx, "Mint.jpg");
    await addToInventory(ctx, yarn(categoryId, { photo }));

    expect(
      await addToInventory(ctx, yarn(categoryId, { name: "Wool", photo })),
    ).toEqual({ ok: false, fieldErrors: { photo: "upload-missing" } });
    expect(await browseInventory(ctx)).toHaveLength(1);
  });

  test("takes images only", async ({ ctx }) => {
    expect(
      await preparePhotoUpload(ctx, {
        name: "Label.pdf",
        contentType: "application/pdf",
        size: 100,
      }),
    ).toEqual({ ok: false, error: "unsupported-file-type" });
  });
});

describe("editing a variant's photo", () => {
  test("adds one to a variant without", async ({ ctx }) => {
    const added = await addToInventory(ctx, yarn(await yarnCategory(ctx)));
    if (!added.ok) throw new Error(JSON.stringify(added));
    const { variantId } = added.value;

    const result = await updateVariant(ctx, {
      id: variantId,
      name: "",
      color: "#6fd3a0",
      fieldValues: {},
      photo: await uploadPhoto(ctx, "Mint.jpg"),
    });

    expect(result).toEqual({ ok: true });
    expect(await opens(ctx, (await photoOf(ctx, variantId))!)).toBe(true);
  });

  test("replacing it deletes the old stored file", async ({ ctx }) => {
    const mint = await yarnWithPhoto(ctx);
    const better = await uploadPhoto(ctx, "Better.jpg");

    expect(await updateVariant(ctx, { ...mint.edit, photo: better })).toEqual({
      ok: true,
    });

    const photoId = await photoOf(ctx, mint.variantId);
    expect(photoId).not.toBe(mint.photoId);
    expect(await opens(ctx, photoId!)).toBe(true);
    expect(await opens(ctx, mint.photoId)).toBe(false);
    expect(await isStored(mint.photo)).toBe(false);
    expect(await isStored(better)).toBe(true);
  });

  test("removing it deletes the stored file and keeps the colour", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);

    expect(await updateVariant(ctx, { ...mint.edit, photo: null })).toEqual({
      ok: true,
    });

    const [listed] = await browseInventory(ctx);
    expect(listed.photoId).toBeNull();
    expect(listed.color).toBe("#6fd3a0");
    expect(await opens(ctx, mint.photoId)).toBe(false);
    expect(await isStored(mint.photo)).toBe(false);
  });

  test("an edit that says nothing of it keeps it", async ({ ctx }) => {
    const mint = await yarnWithPhoto(ctx);

    await updateVariant(ctx, { ...mint.edit, name: "Mint" });

    expect(await photoOf(ctx, mint.variantId)).toBe(mint.photoId);
    expect(await isStored(mint.photo)).toBe(true);
  });

  test("a refused edit keeps the photo it has and changes nothing", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);

    const removing = { ...mint.edit, color: "", photo: null };
    expect(await updateVariant(ctx, removing)).toEqual({
      ok: false,
      fieldErrors: { color: "color-required" },
    });
    // Its own photo is recorded already: it can't be sent as a new one.
    const again = { ...mint.edit, name: "Mint", photo: mint.photo };
    expect(await updateVariant(ctx, again)).toEqual({
      ok: false,
      fieldErrors: { photo: "upload-missing" },
    });

    const { variant } = (await getVariant(ctx, mint.variantId))!;
    expect(variant).toMatchObject({ name: "", photoId: mint.photoId });
    expect(await isStored(mint.photo)).toBe(true);
  });

  test("photos sent at the same time leave one, and one stored file", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    const photos = await Promise.all(
      ["A.jpg", "B.jpg", "C.jpg", "D.jpg"].map((name) =>
        uploadPhoto(ctx, name),
      ),
    );

    const results = await Promise.all(
      photos.map((photo) => updateVariant(ctx, { ...mint.edit, photo })),
    );

    expect(results.every(({ ok }) => ok)).toBe(true);
    const stored = await Promise.all([mint.photo, ...photos].map(isStored));
    expect(stored.filter(Boolean)).toHaveLength(1);
    const photoId = await photoOf(ctx, mint.variantId);
    expect(await opens(ctx, photoId!)).toBe(true);
  });
});

describe("deleting what has a photo", () => {
  /** Adds a second variant, with a photo of its own. */
  async function addRose(
    ctx: StorageContext,
    { categoryId, itemId }: { categoryId: string; itemId: string },
  ) {
    const photo = await uploadPhoto(ctx, "Rose.jpg");
    const added = await addToInventory(
      ctx,
      yarn(categoryId, {
        itemId,
        variantName: "Rose",
        existingVariantName: "Mint",
        photo,
      }),
    );
    if (!added.ok) throw new Error(JSON.stringify(added));
    return { variantId: added.value.variantId, photo };
  }

  test("deleting the variant deletes its stored file, and no other", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    const rose = await addRose(ctx, mint);

    expect(await deleteVariant(ctx, rose.variantId)).toEqual({ ok: true });

    expect(await isStored(rose.photo)).toBe(false);
    expect(await isStored(mint.photo)).toBe(true);
    expect(await photoOf(ctx, mint.variantId)).toBe(mint.photoId);
  });

  test("deleting the last active variant deletes the archived ones' too", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    const rose = await addRose(ctx, mint);
    await archiveVariant(ctx, mint.variantId);

    const deleted = await deleteVariant(ctx, rose.variantId, {
      withItem: true,
    });

    expect(deleted).toEqual({ ok: true });
    expect(await opens(ctx, mint.photoId)).toBe(false);
    expect(await isStored(mint.photo)).toBe(false);
    expect(await isStored(rose.photo)).toBe(false);
  });

  test("deleting the material deletes all its variants' stored files", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    const rose = await addRose(ctx, mint);

    expect(await deleteItem(ctx, mint.itemId)).toEqual({ ok: true });

    expect(await opens(ctx, mint.photoId)).toBe(false);
    expect(await isStored(mint.photo)).toBe(false);
    expect(await isStored(rose.photo)).toBe(false);
  });

  test("deleting the category deletes the stored files of all in it", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    const elsewhere = await yarnWithPhoto(ctx);

    expect(await deleteCategory(ctx, mint.categoryId)).toEqual({ ok: true });

    expect(await opens(ctx, mint.photoId)).toBe(false);
    expect(await isStored(mint.photo)).toBe(false);
    expect(await isStored(elsewhere.photo)).toBe(true);
  });

  test("deleting the account deletes the stored file", async ({ ctx }) => {
    const mint = await yarnWithPhoto(ctx);
    const member = await addMember(ctx);

    await deleteAccount(member);

    expect(await isStored(mint.photo)).toBe(false);
  });

  test("what history refers to keeps its photo, as it can't be deleted", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    await recordHistory(ctx, { variantId: mint.variantId });
    const inHistory = { ok: false, error: "in-history" };

    expect(
      await deleteVariant(ctx, mint.variantId, { withItem: true }),
    ).toEqual(inHistory);
    expect(await deleteItem(ctx, mint.itemId)).toEqual(inHistory);
    expect(await deleteCategory(ctx, mint.categoryId)).toEqual(inHistory);

    expect(await photoOf(ctx, mint.variantId)).toBe(mint.photoId);
    expect(await opens(ctx, mint.photoId)).toBe(true);
    expect(await isStored(mint.photo)).toBe(true);
  });
});

describe("another workspace", () => {
  test("cannot see, take, change or delete a variant's photo", async ({
    ctx,
  }) => {
    const mint = await yarnWithPhoto(ctx);
    const stranger = await createWorkspace();
    const theirs = await uploadPhoto(stranger, "Theirs.jpg");
    const notFound = { ok: false, error: "not-found" };
    const missing = { ok: false, fieldErrors: { photo: "upload-missing" } };

    expect(await opens(stranger, mint.photoId)).toBe(false);
    for (const photo of [theirs, null]) {
      expect(await updateVariant(stranger, { ...mint.edit, photo })).toEqual(
        notFound,
      );
    }
    expect(
      await deleteVariant(stranger, mint.variantId, { withItem: true }),
    ).toEqual(notFound);
    expect(await deleteItem(stranger, mint.itemId)).toEqual(notFound);
    expect(await deleteCategory(stranger, mint.categoryId)).toEqual(notFound);

    // Nor use what the workspace uploaded, saved or not.
    const unsaved = await uploadPhoto(ctx, "Unsaved.jpg");
    const categoryId = await yarnCategory(stranger);
    for (const photo of [mint.photo, unsaved]) {
      expect(
        await addToInventory(stranger, yarn(categoryId, { photo })),
      ).toEqual(missing);
      expect(await isStored(photo)).toBe(true);
    }

    expect(await photoOf(ctx, mint.variantId)).toBe(mint.photoId);
  });
});
