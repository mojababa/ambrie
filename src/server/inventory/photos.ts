import { and, eq, type SQL } from "drizzle-orm";

import { items, variantPhotos, variants } from "@/db/schema";
import { variantPhotoKinds } from "@/lib/variant-values";
import {
  checkUpload,
  deleteFiles,
  prepareUpload,
  recordChecked,
  workspaceFiles,
  type CheckedUpload,
  type PreparedUpload,
  type StorageContext,
  type TxStorage,
  type Upload,
  type UploadError,
  type UploadRequest,
} from "@/server/files/files";
import { deleteUnlessInHistory } from "@/server/history";
import { ok, type Result } from "@/server/result";

// A variant's photo: a picture of the real thing, at most one, uploaded
// through the shared upload service. It is saved with the rest of the
// variant (`addToInventory`, `updateVariant`), and its stored file goes when
// it is replaced or removed, or when what it belongs to is deleted.

/** Deletes stored files, for once their transaction has committed. */
export type CleanUp = () => Promise<void>;

/**
 * Where the browser uploads a photo for a variant, which may not be added
 * yet: it becomes the variant's as that is saved.
 */
export function preparePhotoUpload(
  ctx: StorageContext,
  request: UploadRequest,
): Promise<Result<PreparedUpload, UploadError>> {
  return prepareUpload(ctx, workspaceFiles(ctx), request, variantPhotoKinds);
}

/**
 * Whether `upload`, if there is one, arrived and can be a variant's photo:
 * for `recordPhoto` to record once nothing else in the form is refused.
 */
export async function checkPhoto(
  ctx: StorageContext,
  upload: Upload | null | undefined,
): Promise<Result<CheckedUpload | undefined, UploadError>> {
  if (!upload) return ok(undefined);
  return checkUpload(ctx, workspaceFiles(ctx), upload, variantPhotoKinds);
}

/**
 * Records the photo `checkPhoto` let through, if there is one, in the
 * transaction `ctx.db`: its file's id, for `setPhoto`. Refused when another
 * save took it meanwhile, so it comes before anything else is written.
 */
export async function recordPhoto(
  ctx: TxStorage,
  checked: CheckedUpload | undefined,
): Promise<Result<string | null, "upload-missing">> {
  if (!checked) return ok(null);
  const file = await recordChecked(ctx, workspaceFiles(ctx), checked);
  return file.ok ? ok(file.value.id) : file;
}

/**
 * Makes the workspace's file `fileId` the variant's photo, or, with null,
 * leaves it without one, in the transaction `ctx.db`. The caller has locked
 * the variant's item, so changes to its photo go one at a time, and runs the
 * returned clean-up of the photo it had once the transaction has committed.
 */
export async function setPhoto(
  ctx: TxStorage,
  variantId: string,
  fileId: string | null,
): Promise<CleanUp> {
  const [had] = await ctx.db
    .select({ fileId: variantPhotos.fileId })
    .from(variantPhotos)
    .where(eq(variantPhotos.variantId, variantId));
  if (fileId) {
    await ctx.db
      .insert(variantPhotos)
      .values({ variantId, fileId })
      .onConflictDoUpdate({
        target: variantPhotos.variantId,
        set: { fileId, updatedAt: new Date() },
      });
  }
  return deleteFiles(ctx, workspaceFiles(ctx), had ? [had.fileId] : []);
}

/**
 * Runs `remove`, which hard-deletes variants (alone, or with their item or
 * category), in a transaction, and then the clean-up it returns: that of
 * `deletePhotos`. Refused, with every file kept, when history refers to any
 * of what would go (see `deleteUnlessInHistory`).
 */
export function deleteWithPhotos<E extends string>(
  ctx: StorageContext,
  remove: (ctx: TxStorage) => Promise<Result<CleanUp, E>>,
): Promise<Result<undefined, E | "in-history">> {
  return deleteUnlessInHistory(async (): Promise<Result<undefined, E>> => {
    const removed = await ctx.db.transaction((tx) =>
      remove({ ...ctx, db: tx }),
    );
    if (!removed.ok) return removed;
    await removed.value();
    return ok();
  });
}

/**
 * Deletes the photos of the workspace's variants meeting `condition` (on
 * `variants` and `items`), in the transaction `ctx.db`, which deletes the
 * variants next. The caller has locked their items, so none gets a photo
 * meanwhile, and runs the returned clean-up once it has committed.
 */
export async function deletePhotos(
  ctx: TxStorage,
  condition: SQL,
): Promise<CleanUp> {
  const photos = await ctx.db
    .select({ fileId: variantPhotos.fileId })
    .from(variantPhotos)
    .innerJoin(variants, eq(variants.id, variantPhotos.variantId))
    .innerJoin(items, eq(items.id, variants.itemId))
    .where(and(eq(variants.workspaceId, ctx.workspaceId), condition));
  return deleteFiles(
    ctx,
    workspaceFiles(ctx),
    photos.map(({ fileId }) => fileId),
  );
}
