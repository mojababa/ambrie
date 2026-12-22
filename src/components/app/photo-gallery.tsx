"use client";

import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Star,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { FileButton } from "@/components/ui/file-button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { ListMotion } from "@/components/ui/list-motion";
import { Notice } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { photoFrameStyle } from "@/components/ui/styles";
import { acceptedTypes, fileLimits, type FileKind } from "@/lib/files";
import type {
  PreparedUpload,
  Upload,
  UploadRequest,
} from "@/server/files/files";
import { cn } from "@/lib/utils";
import type { Result } from "@/server/result";

import {
  UploadQueue,
  uploadFile,
  useUploadQueue,
  type BrowserUploadError,
} from "./file-uploads";
import { StoredImage } from "./stored-image";

/** A photo in a gallery: a stored image file. */
export type GalleryPhoto = {
  /** The stored file's id. */
  id: string;
  name: string;
  /** Whether it is the cover, shown for what it belongs to. */
  cover: boolean;
};

type ActionState<E> = { error: E | null };

/** What a gallery of photos does through its owner's server actions. */
export type GalleryActions<E extends string> = {
  /** Where the browser uploads a photo, or why it can't. */
  prepare: (request: UploadRequest) => Promise<Result<PreparedUpload, E>>;
  /** Adds the photo uploaded. */
  record: (upload: Upload) => Promise<ActionState<E>>;
  /**
   * Makes the photo `id` the cover, or deletes it (`intent` "cover" or
   * "delete"), as a form action.
   */
  act: (
    previous: ActionState<E | "save-failed">,
    form: FormData,
  ) => Promise<ActionState<E>>;
  /** Why it was refused, as the user reads it. */
  describe: (error: E | BrowserUploadError | "save-failed") => string;
};

/**
 * Photos of something: a project, or an offer. Several are added at once,
 * from the gallery or, on a phone, the camera; each opens full size, to
 * page through, make the cover or delete.
 */
export function PhotoGallery<E extends string>({
  title,
  hint,
  photos,
  kinds,
  arch = false,
  actions,
}: {
  title: string;
  hint: string;
  photos: GalleryPhoto[];
  /** The kinds of file it takes. */
  kinds: readonly FileKind[];
  /** Whether they are of a finished piece, shown in arches. */
  arch?: boolean;
  actions: GalleryActions<E>;
}) {
  const t = useTranslations("Photos");
  const { uploads, uploading, upload } = useUploadQueue<E | BrowserUploadError>(
    (file) =>
      uploadFile(file, kinds, {
        prepare: actions.prepare,
        record: actions.record,
      }),
    "upload-failed",
  );
  const [openId, setOpenId] = useState<string>();
  /** The photo shown full size; -1 when none is. */
  const openIndex = photos.findIndex((photo) => photo.id === openId);

  const picker = (camera: boolean) => (
    <FileButton
      variant="outline"
      // Only phones and tablets take a photo there and then.
      className={camera ? "hidden pointer-coarse:inline-flex" : undefined}
      multiple={!camera}
      capture={camera ? "environment" : undefined}
      accept={acceptedTypes(kinds)}
      disabled={uploading}
      onPick={(files) => void upload(files)}
    >
      {camera ? <Camera aria-hidden /> : <ImagePlus aria-hidden />}
      {t(camera ? "takePhoto" : "add")}
    </FileButton>
  );

  return (
    <section aria-label={title} className="flex flex-col gap-space-3">
      <div className="flex flex-col gap-space-1">
        <h2 className="text-title-md">{title}</h2>
        <p className="text-small text-ink-muted">{hint}</p>
      </div>
      <div className="flex flex-col gap-space-2">
        <div className="flex flex-wrap gap-space-3">
          {picker(false)}
          {picker(true)}
        </div>
        <p className="text-small text-ink-muted">{t("limits", fileLimits)}</p>
        <UploadQueue
          uploads={uploads}
          uploadingLabel={(name) => t("uploading", { name })}
          failedLabel={(name, error) =>
            t("failed", { name, reason: actions.describe(error) })
          }
        />
      </div>
      <ListMotion>
        {photos.length === 0 ? (
          <EmptyStateInline>{t("none")}</EmptyStateInline>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-space-3">
            {photos.map((photo, index) => (
              <li key={photo.id} data-list-item className="relative">
                <button
                  type="button"
                  aria-label={t("open", {
                    number: index + 1,
                    name: photo.name,
                  })}
                  className={cn(
                    photoFrameStyle(arch),
                    "block w-full cursor-pointer overflow-hidden",
                  )}
                  onClick={() => setOpenId(photo.id)}
                >
                  <StoredImage
                    fileId={photo.id}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </button>
                {photo.cover && (
                  <Pill
                    tone="calm"
                    className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-space-1"
                  >
                    <Star aria-hidden className="size-3" />
                    {t("cover")}
                  </Pill>
                )}
              </li>
            ))}
          </ul>
        )}
      </ListMotion>
      <Dialog
        open={openIndex >= 0}
        onOpenChange={(next) => {
          if (!next) setOpenId(undefined);
        }}
      >
        {openIndex >= 0 && (
          <PhotoViewer
            photos={photos}
            index={openIndex}
            onShow={(index) => setOpenId(photos[index].id)}
            actions={actions}
          />
        )}
      </Dialog>
    </section>
  );
}

/** One photo full size, with the way to the others and what to do with it. */
function PhotoViewer<E extends string>({
  photos,
  index,
  onShow,
  actions,
}: {
  photos: GalleryPhoto[];
  index: number;
  onShow: (index: number) => void;
  actions: GalleryActions<E>;
}) {
  const t = useTranslations("Photos");
  const photo = photos[index];
  const count = photos.length;

  return (
    <DialogContent
      showCloseButton={false}
      className="sm:max-w-3xl"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" && index > 0) onShow(index - 1);
        if (event.key === "ArrowRight" && index < count - 1) onShow(index + 1);
      }}
    >
      <div className="flex items-baseline justify-between gap-space-3 pr-space-1">
        <DialogTitle className="truncate">{photo.name}</DialogTitle>
        <span className="shrink-0 text-ink-muted tabular-nums">
          {t("position", { number: index + 1, count })}
        </span>
      </div>
      <StoredImage
        key={photo.id}
        fileId={photo.id}
        alt={photo.name}
        className="max-h-[65vh] w-full rounded-card-sm bg-surface-track object-contain"
      />
      <div className="flex items-center justify-between gap-space-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t("previous")}
          disabled={index === 0}
          onClick={() => onShow(index - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <PhotoActions key={photo.id} photo={photo} actions={actions} />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t("next")}
          disabled={index === count - 1}
          onClick={() => onShow(index + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <DialogClose render={<Button type="button" variant="outline" />}>
        {t("close")}
      </DialogClose>
    </DialogContent>
  );
}

/**
 * Makes the photo the cover, or deletes it. Each photo has its own, so a
 * refusal shows beside the photo it was for.
 */
function PhotoActions<E extends string>({
  photo,
  actions,
}: {
  photo: GalleryPhoto;
  actions: GalleryActions<E>;
}) {
  const t = useTranslations("Photos");
  const [state, act, acting] = useSaveAction<ActionState<E | "save-failed">>(
    actions.act,
    { error: null },
    "save-failed",
  );
  return (
    <div className="flex flex-col items-center gap-space-2">
      <form action={act} className="flex flex-wrap justify-center gap-space-2">
        <input type="hidden" name="id" value={photo.id} />
        {photo.cover ? (
          <span className="flex items-center gap-space-1 px-space-2 text-ink-muted">
            <Star aria-hidden className="size-4" />
            {t("cover")}
          </span>
        ) : (
          <Button
            type="submit"
            name="intent"
            value="cover"
            variant="outline"
            disabled={acting}
          >
            <Star aria-hidden />
            {t("useAsCover")}
          </Button>
        )}
        <Button
          type="submit"
          name="intent"
          value="delete"
          variant="destructive"
          disabled={acting}
          onClick={(event) => {
            if (!window.confirm(t("confirmDelete"))) event.preventDefault();
          }}
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </Button>
      </form>
      {state.error && (
        <Notice tone="error">{actions.describe(state.error)}</Notice>
      )}
    </div>
  );
}
