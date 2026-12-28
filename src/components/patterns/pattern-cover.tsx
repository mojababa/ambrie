import type { ReactNode } from "react";

import { SectionIcon } from "@/components/app/section-icon";
import { StoredImage } from "@/components/app/stored-image";
import { cn } from "@/lib/utils";

/**
 * A pattern's cover, cropped to 4:3, or else the patterns icon, with
 * `children` on it.
 */
export function PatternCover({
  coverId,
  alt,
  loading,
  className,
  children,
}: {
  /** The cover's file id, if it has one. */
  coverId: string | null | undefined;
  /** Empty when it only decorates the name next to it. */
  alt: string;
  loading?: "lazy";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-card-sm bg-hobby-crochet-tint",
        className,
      )}
    >
      {coverId ? (
        // Out of the flow: a large image never stretches its area.
        <StoredImage
          fileId={coverId}
          alt={alt}
          loading={loading}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <SectionIcon section="patterns" className="size-12" />
      )}
      {children}
    </div>
  );
}
