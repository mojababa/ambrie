import { FileText, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { StoredImage } from "@/components/app/stored-image";
import {
  itemLinkStyle,
  listStyle,
  panelListStyle,
} from "@/components/ui/styles";
import { fileUrl } from "@/lib/files";
import { cn } from "@/lib/utils";
import type { PatternAttachment } from "@/server/patterns/attachments";

/** A list of files or links: a card of its own, or rows of a panel. */
export const fileListStyle = (inPanel: boolean) =>
  inPanel ? panelListStyle : listStyle;

/** What one of them opens, by its icon and name, inside its link. */
export function FileName({
  icon: Icon,
  name,
  inPanel,
}: {
  icon: LucideIcon;
  name: string;
  inPanel: boolean;
}) {
  if (!inPanel) {
    return (
      <>
        <Icon aria-hidden className="size-4.5 shrink-0" />
        <span className="min-w-0 truncate">{name}</span>
      </>
    );
  }
  return (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-track text-ink">
        <Icon aria-hidden className="size-4.5" />
      </span>
      <span className="min-w-0 font-semibold wrap-anywhere text-pink-deep">
        {name}
      </span>
    </>
  );
}

/**
 * Attached PDFs, each opening at `pdfHref` (the app's viewer), and
 * images, each opening on its own.
 */
export function AttachmentLists({
  attachments,
  pdfHref,
  inPanel = false,
}: {
  attachments: Pick<PatternAttachment, "id" | "name" | "kind">[];
  pdfHref: (fileId: string) => string;
  inPanel?: boolean;
}) {
  const t = useTranslations("Patterns.files");
  const pdfs = attachments.filter((attachment) => attachment.kind === "pdf");
  const images = attachments.filter(
    (attachment) => attachment.kind === "image",
  );
  return (
    <>
      {pdfs.length > 0 && (
        <ul className={fileListStyle(inPanel)}>
          {pdfs.map((pdf) => (
            <li key={pdf.id}>
              <Link
                href={pdfHref(pdf.id)}
                className={cn(
                  itemLinkStyle,
                  "flex min-h-control items-center gap-space-3",
                  inPanel ? "py-space-2" : "px-space-4 py-space-3",
                )}
              >
                <FileName icon={FileText} name={pdf.name} inPanel={inPanel} />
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
