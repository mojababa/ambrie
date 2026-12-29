import { SectionIcon } from "@/components/app/section-icon";
import { StoredImage } from "@/components/app/stored-image";

/**
 * A pattern's cover in a small arch, or else the patterns icon, to go beside
 * a page's title.
 */
export function PatternThumbnail({
  coverId,
  alt,
}: {
  /** The cover's file id, if it has one. */
  coverId: string | null | undefined;
  alt: string;
}) {
  return (
    // Its size and corners are the design system's own; none has a token.
    <span className="flex h-[70px] w-14 shrink-0 items-center justify-center overflow-hidden rounded-t-[28px] rounded-b-[8px] bg-hobby-crochet-tint">
      {coverId ? (
        <StoredImage
          fileId={coverId}
          alt={alt}
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <SectionIcon section="patterns" className="size-6" />
      )}
    </span>
  );
}
