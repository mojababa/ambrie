import { FileText } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { StoredImage } from "@/components/app/stored-image";
import { buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { itemLinkStyle, listStyle } from "@/components/ui/styles";
import { fileUrl } from "@/lib/files";
import { cn } from "@/lib/utils";
import type { PatternAttachment } from "@/server/patterns/attachments";

/**
 * A pattern's PDFs, each opening in the app's viewer, and its images, each
 * opening on its own.
 */
export function PatternFiles({
  patternId,
  attachments,
}: {
  patternId: string;
  attachments: PatternAttachment[];
}) {
  const t = useTranslations("Patterns.files");
  return (
    <section aria-label={t("title")} className="flex flex-col gap-space-3">
      <div className="flex flex-wrap items-center justify-between gap-space-3">
        <h2 className="text-title-md">{t("title")}</h2>
        <Link
          href={`/patterns/${patternId}/files`}
          className={buttonVariants({ variant: "outline" })}
        >
          {attachments.length ? t("manage") : t("add")}
        </Link>
      </div>
      {!attachments.length && <EmptyStateInline>{t("none")}</EmptyStateInline>}
      <AttachmentLists
        attachments={attachments}
        pdfHref={(id) => `/patterns/${patternId}/files/${id}`}
      />
    </section>
  );
}

/**
 * Attached PDFs, each opening at `pdfHref` (the app's viewer), and
 * images, each opening on its own.
 */
export function AttachmentLists({
  attachments,
  pdfHref,
}: {
  attachments: Pick<PatternAttachment, "id" | "name" | "kind">[];
  pdfHref: (fileId: string) => string;
}) {
  const t = useTranslations("Patterns.files");
  const pdfs = attachments.filter((attachment) => attachment.kind === "pdf");
  const images = attachments.filter(
    (attachment) => attachment.kind === "image",
  );
  return (
    <>
      {pdfs.length > 0 && (
        <ul className={listStyle}>
          {pdfs.map((pdf) => (
            <li key={pdf.id}>
              <Link
                href={pdfHref(pdf.id)}
                className={cn(
                  itemLinkStyle,
                  "flex min-h-control items-center gap-space-3 px-space-4 py-space-3",
                )}
              >
                <FileText aria-hidden className="size-5 shrink-0" />
                <span className="min-w-0 truncate">{pdf.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {images.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-space-3">
          {images.map((image) => (
            <li key={image.id}>
              <a
                href={fileUrl(image.id)}
                target="_blank"
                rel="noopener"
                aria-label={t("openImage", { name: image.name })}
                className="block"
              >
                <StoredImage
                  fileId={image.id}
                  alt={image.name}
                  loading="lazy"
                  className="aspect-4/3 w-full rounded-card-sm border object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
