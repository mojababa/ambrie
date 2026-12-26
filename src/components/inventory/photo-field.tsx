"use client";

import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";

import {
  prepareVariantPhotoUploadAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import type { InventoryError } from "@/app/[locale]/(app)/inventory/errors";
import {
  fileRefusal,
  uploadFile,
  type BrowserUploadError,
} from "@/components/app/file-uploads";
import { RefusalMessage } from "@/components/forms/inputs";
import { Button } from "@/components/ui/button";
import { FileButton } from "@/components/ui/file-button";
import { Legend } from "@/components/ui/label";
import { acceptedTypes, fileLimits } from "@/lib/files";
import { inputsRefusal } from "@/lib/sent-values";
import { variantPhotoKinds } from "@/lib/variant-values";
import type { Upload } from "@/server/files/files";

import { VariantPhoto } from "./variant-photo";

/**
 * What a form does about the variant's photo: a file picked to be it, null
 * to go without one, or undefined to leave it as it is.
 */
export type PhotoChoice = File | null | undefined;

type SaveAction = (previous: FormState, form: FormData) => Promise<FormState>;

/**
 * Uploads of a form that was then refused for something else, by the file
 * picked: sent again, it uses the same one.
 */
const uploads = new WeakMap<File, Upload>();

/**
 * `action` for a form with a `PhotoField`: it first uploads the photo picked,
 * straight to storage, and names it in the form, so that both are saved
 * together. When that fails, nothing is saved and the form is refused with
 * what was typed.
 */
export function withPhoto(action: SaveAction, photo: PhotoChoice): SaveAction {
  // As `useSaveAction` does, for a form sent before the page is interactive.
  // It goes without its photo, whose input has no name: the app's functions
  // never take a file's bytes.
  if (typeof window === "undefined") return action;
  return async (previous, form) => {
    if (photo === null) form.set("removePhoto", "1");
    if (!photo) return action(previous, form);

    let upload = uploads.get(photo);
    uploads.delete(photo);
    if (!upload) {
      const error = await uploadFile<InventoryError>(photo, variantPhotoKinds, {
        prepare: prepareVariantPhotoUploadAction,
        record: async (sent) => {
          upload = sent;
          return { error: null };
        },
      }).catch((error: unknown): BrowserUploadError => {
        // Not the upload's failure: the session ended, or the page is from
        // before a deploy (see `useSaveAction`).
        unstable_rethrow(error);
        if (unstable_isUnrecognizedActionError(error)) throw error;
        console.error(error);
        return "upload-failed";
      });
      if (error) return inputsRefusal({ fieldErrors: { photo: error } }, form);
    }
    form.set("photoKey", upload!.key);
    form.set("photoName", upload!.name);
    const state = await action(previous, form);
    if (state.values && !state.fieldErrors?.photo) uploads.set(photo, upload!);
    return state;
  };
}

/**
 * Picks a variant's photo, or takes it on a phone, and shows it. The form
 * holds the choice, and saves it with `withPhoto`: a file can't be put back
 * in its input once the form is refused.
 */
export function PhotoField({
  photoId = null,
  choice,
  onChoose,
  error,
}: {
  /** The file id of the photo the variant has, if any. */
  photoId?: string | null;
  choice: PhotoChoice;
  onChoose: (choice: PhotoChoice) => void;
  /** Why the photo wasn't saved, if it was refused: the message. */
  error?: string;
}) {
  const t = useTranslations("Inventory.photo");
  const tPhotos = useTranslations("Photos");
  const tErrors = useTranslations("Inventory.errors");
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  // What was picked last, if the app doesn't take it.
  const [refusal, setRefusal] = useState<BrowserUploadError | null>(null);
  // Whether `error` is about a photo no longer chosen. A form refused again
  // renders this field afresh.
  const [changed, setChanged] = useState(false);
  const message = refusal
    ? tErrors(refusal, fileLimits)
    : changed
      ? undefined
      : error;
  const stored = choice === undefined ? photoId : null;
  const shown = choice ?? stored;

  function choose(next: PhotoChoice) {
    setChanged(true);
    onChoose(next);
  }

  function pick([file]: File[]) {
    const refused = fileRefusal(file, variantPhotoKinds);
    setRefusal(refused);
    if (!refused) choose(file);
  }

  // Picked before the page was interactive, when nothing was listening.
  const takeEarlyPick = useEffectEvent(() => {
    const input = picker.current!;
    const early = [...(input.files ?? [])];
    input.value = "";
    if (early.length) pick(early);
  });
  // A form that went through is reset, for the next one to start afresh.
  const startAfresh = useEffectEvent(() => {
    setRefusal(null);
    onChoose(undefined);
  });
  useEffect(() => {
    takeEarlyPick();
    const { form } = picker.current!;
    const reset = () => startAfresh();
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  const input = {
    variant: "outline",
    accept: acceptedTypes(variantPhotoKinds),
    "aria-describedby": message ? `${id}-limits ${id}-error` : `${id}-limits`,
    onPick: pick,
  } as const;

  return (
    <fieldset className="flex min-w-0 flex-col gap-space-2">
      <Legend className="mb-space-2">{t("label")}</Legend>
      {shown && (
        <div className="aspect-4/3 w-40 overflow-hidden rounded-card-sm border">
          <VariantPhoto
            photo={shown}
            alt={choice ? choice.name : t("current")}
            className="size-full object-cover"
          />
        </div>
      )}
      <div className="flex flex-wrap gap-space-3">
        <FileButton
          {...input}
          ref={picker}
          aria-invalid={message ? true : undefined}
        >
          <ImagePlus aria-hidden />
          {t(shown ? "change" : "choose")}
        </FileButton>
        <FileButton
          {...input}
          capture="environment"
          // Only phones and tablets take a photo there and then.
          className="hidden pointer-coarse:inline-flex"
        >
          <Camera aria-hidden />
          {tPhotos("takePhoto")}
        </FileButton>
        {shown && (
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setRefusal(null);
              choose(photoId ? null : undefined);
              // This button goes, and would take the focus with it.
              picker.current?.focus();
            }}
          >
            <Trash2 aria-hidden />
            {t("remove")}
          </Button>
        )}
      </div>
      <div>
        <p id={`${id}-limits`} className="text-caption text-ink-muted">
          {t("limits", fileLimits)}
        </p>
        {/* Read out as a photo is picked, with no form sent. */}
        <div aria-live="polite">
          <RefusalMessage
            id={`${id}-error`}
            error={message}
            className="mt-1.5"
          />
        </div>
      </div>
    </fieldset>
  );
}
