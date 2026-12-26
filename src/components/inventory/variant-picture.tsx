import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { PickedImage } from "@/components/app/picked-image";
import { StoredImage } from "@/components/app/stored-image";
import type { Placeholder } from "@/lib/placeholders";
import { cn } from "@/lib/utils";

import { Swatch } from "./swatch";

/**
 * A variant's picture area: its photo, cropped to fill it, or else its
 * category's drawing in the variant's colour, or a plain tile in it. Those
 * are decoration: the variant is named beside them. The colour is the same
 * in both themes; the outline is ink, so that it shows white on a light
 * card, and black on a dark one.
 */
export function VariantPicture({
  photo,
  name,
  color,
  placeholder,
  className,
}: {
  /** Its file id, or a file picked and not saved yet; null for none. */
  photo: string | File | null;
  /** What the variant goes by, with its item: the photo is described by it. */
  name: string;
  color: string;
  /** Its category's. */
  placeholder: Placeholder | null;
  className?: string;
}) {
  const t = useTranslations("Inventory.photo");
  if (photo) {
    const image = {
      alt: t("alt", { name }),
      // Out of the flow: a large photo never stretches its area.
      className: "absolute inset-0 size-full object-cover",
    };
    return (
      <div
        data-slot="variant-picture"
        className={cn(
          "relative aspect-4/3 overflow-hidden bg-surface-track",
          className,
        )}
      >
        {typeof photo === "string" ? (
          <StoredImage fileId={photo} loading="lazy" {...image} />
        ) : (
          <PickedImage file={photo} {...image} />
        )}
      </div>
    );
  }
  return (
    <div
      aria-hidden
      data-slot="variant-picture"
      className={cn(
        "flex aspect-4/3 items-center justify-center overflow-hidden bg-hobby-crochet-tint",
        className,
      )}
    >
      {placeholder === "yarn" ? (
        <YarnBall color={color} />
      ) : placeholder === "hook" ? (
        <Hook color={color} />
      ) : (
        <Swatch
          color={color}
          className="aspect-square h-auto w-[38%] rounded-card-lg"
        />
      )}
    </div>
  );
}

// The design system's drawings, with their own sizes; none has a token.

function Drawing({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      strokeLinecap="round"
      className="block h-auto w-[62%]"
    >
      {children}
    </svg>
  );
}

function YarnBall({ color }: { color: string }) {
  const tail = "M108 92c14 4 22 14 38 10";
  return (
    <Drawing>
      <path d={tail} strokeWidth="7" className="stroke-ink/20" />
      <path d={tail} strokeWidth="4" stroke={color} />
      <circle
        cx="76"
        cy="60"
        r="42"
        fill={color}
        strokeWidth="1.5"
        className="stroke-ink/20"
      />
      <path
        d="M40 42c22 10 52 10 74 0M35 60c24 10 58 10 82 0M42 80c20 8 48 8 68 0M58 22c-10 18-10 60 2 78M92 20c10 20 10 58-2 80"
        strokeWidth="2"
        className="stroke-night/20"
      />
    </Drawing>
  );
}

function Hook({ color }: { color: string }) {
  const parts = [
    { d: "M30 100L66 70", width: 16 },
    { d: "M40 92L126 20", width: 6 },
    { d: "M126 20c6-7 15 0 8 7", width: 5 },
  ];
  return (
    <Drawing>
      {/* The outline: the same parts, wider, faded as one. */}
      <g className="stroke-ink" opacity="0.2">
        {parts.map(({ d, width }) => (
          <path key={d} d={d} strokeWidth={width + 3} />
        ))}
      </g>
      <g stroke={color}>
        {parts.map(({ d, width }) => (
          <path key={d} d={d} strokeWidth={width} />
        ))}
      </g>
      <path d="M30 100L126 20" strokeWidth="1" className="stroke-night/20" />
    </Drawing>
  );
}
