import type { ComponentProps } from "react";

import { PickedImage } from "@/components/app/picked-image";
import { StoredImage } from "@/components/app/stored-image";

/** A variant's photo: a stored file, by its id, or one picked, not saved yet. */
export function VariantPhoto({
  photo,
  ...props
}: Omit<ComponentProps<"img">, "src" | "alt" | "ref"> & {
  photo: string | File;
  alt: string;
}) {
  return typeof photo === "string" ? (
    <StoredImage fileId={photo} {...props} />
  ) : (
    <PickedImage file={photo} {...props} />
  );
}
