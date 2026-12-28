import { SectionIcon } from "@/components/app/section-icon";
import { StoredImage } from "@/components/app/stored-image";
import { cn } from "@/lib/utils";

// The arch's sizes and corners are the design system's own; none has a token.
const sizes = {
  /** In a list. */
  sm: {
    arch: "h-[54px] w-11 rounded-t-[22px] rounded-b-[6px]",
    icon: "size-5",
  },
  /** Beside a page's title. */
  lg: {
    arch: "h-[70px] w-14 rounded-t-[28px] rounded-b-[8px]",
    icon: "size-6",
  },
};

/** A pattern's cover in a small arch, or else the patterns icon. */
export function PatternThumbnail({
  coverId,
  alt,
  size = "sm",
}: {
  /** The cover's file id, if it has one. */
  coverId: string | null | undefined;
  /** Of the cover; empty when it only decorates the name next to it. */
  alt: string;
  size?: keyof typeof sizes;
}) {
  const { arch, icon } = sizes[size];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden bg-surface-track",
        arch,
      )}
    >
      {coverId ? (
        <StoredImage
          fileId={coverId}
          alt={alt}
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <SectionIcon section="patterns" className={icon} />
      )}
    </span>
  );
}
