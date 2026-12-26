"use client";

import { useCallback, type ComponentProps } from "react";

/** An image file the user picked, shown from their device: not uploaded yet. */
export function PickedImage({
  file,
  alt,
  ...props
}: Omit<ComponentProps<"img">, "src" | "alt" | "ref"> & {
  file: File;
  alt: string;
}) {
  // The address is made as the image shows and let go as it leaves, also
  // when Next.js hides the page and shows it again.
  const show = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(file);
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={show} alt={alt} {...props} />;
}
