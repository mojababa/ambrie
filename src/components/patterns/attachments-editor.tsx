"use client";

import { FileText, ImagePlus, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  attachmentAction,
  attachUploadAction,
  prepareAttachmentUploadAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import type { PatternError } from "@/app/[locale]/(app)/patterns/errors";
import {
  UploadQueue,
  uploadFile,
  useUploadQueue,
} from "@/components/app/file-uploads";
import { StoredImage } from "@/components/app/stored-image";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { FileButton } from "@/components/ui/file-button";
import { ListMotion, MarkRemoving } from "@/components/ui/list-motion";
import { Pill } from "@/components/ui/pill";
import { addBoxStyle, cardStyle } from "@/components/ui/styles";
import { acceptedTypes, fileLimits } from "@/lib/files";
import { patternAttachmentKinds } from "@/lib/patterns";
import { cn } from "@/lib/utils";
import type { PatternAttachment } from "@/server/patterns/attachments";

import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

/**
 * A pattern's PDFs and images: add several at once, pick the cover, remove
 * one. Uploads go one after another, each listed until it is attached.
 */
export function AttachmentsEditor({
  patternId,
  attachments,
}: {
  patternId: string;
  attachments: PatternAttachment[];
}) {
  const t = useTranslations("Patterns.files");
  const tErrors = useTranslations("Patterns.errors");
  const { uploads, uploading, upload } = useUploadQueue<PatternError>(
    (file) =>
      uploadFile(file, patternAttachmentKinds, {
        prepare: (request) => prepareAttachmentUploadAction(patternId, request),
        record: (stored) => attachUploadAction(patternId, stored),
      }),
    "upload-failed",
  );
  const [state, act, acting] = useSaveAction(
    attachmentAction,
    initialState,
    "save-failed",
  );

  return (
    <div className="flex flex-col gap-space-6">
      <section className={cn(addBoxStyle, "flex flex-col gap-space-2")}>
        <FileButton
          variant="outline"
          className="self-start"
          multiple
          accept={acceptedTypes(patternAttachmentKinds)}
          disabled={uploading}
          onPick={(files) => void upload(files)}
        >
          <ImagePlus aria-hidden />
          {t("choose")}
        </FileButton>
        <p className="text-small text-ink-muted">{t("limits", fileLimits)}</p>
        <UploadQueue
          uploads={uploads}
          uploadingLabel={(name) => t("uploading", { name })}
          failedLabel={(name, error) =>
            t("failed", { name, reason: tErrors(error, fileLimits) })
          }
        />
      </section>

      <PatternFormError code={state.error} />
      <ListMotion>
        {attachments.length === 0 ? (
          <EmptyStateInline>{t("none")}</EmptyStateInline>
        ) : (
          <ul className="flex flex-col gap-space-3">
            {attachments.map((attachment) => (
              <li
                key={attachment.id}
                data-list-item
                className={cn(
                  cardStyle,
                  "flex flex-wrap items-center gap-space-3 rounded-card-sm p-space-4",
                )}
              >
                <AttachmentPreview attachment={attachment} />
                {/* Room for the name: the buttons go under it without. */}
                <div className="flex min-w-0 flex-[1_1_8rem] flex-col gap-space-1">
                  <span className="font-medium wrap-anywhere">
                    {attachment.name}
                  </span>
                  {attachment.cover && (
                    <Pill tone="calm" className="self-start">
                      {t("cover")}
                    </Pill>
                  )}
                </div>
                <form
                  action={act}
                  role="group"
                  aria-label={t("fileActions", { name: attachment.name })}
                  className="flex flex-wrap gap-space-3"
                >
                  <input type="hidden" name="id" value={attachment.id} />
                  <MarkRemoving intent="remove" />
                  {attachment.kind === "image" && !attachment.cover && (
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
                    value="remove"
                    variant="destructive"
                    disabled={acting}
                    onClick={(event) => {
                      if (
                        !window.confirm(
                          t("confirmRemove", { name: attachment.name }),
                        )
                      ) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <Trash2 aria-hidden />
                    {t("remove")}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </ListMotion>
    </div>
  );
}

/** A thumbnail of an image, or a PDF icon. */
export function AttachmentPreview({
  attachment,
}: {
  attachment: Pick<PatternAttachment, "id" | "kind">;
}) {
  if (attachment.kind === "image") {
    return (
      <StoredImage
        fileId={attachment.id}
        alt=""
        loading="lazy"
        className="size-14 shrink-0 rounded-sm border object-cover"
      />
    );
  }
  return (
    <span className="flex size-14 shrink-0 items-center justify-center rounded-sm bg-surface-track">
      <FileText aria-hidden className="size-6" />
    </span>
  );
}
