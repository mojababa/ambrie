import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

import { backgroundColor, themeColor } from "@/lib/brand";
import { defaultLocale } from "@/i18n/config";

type IconPurpose = NonNullable<
  NonNullable<MetadataRoute.Manifest["icons"]>[number]["purpose"]
>;
/**
 * One icon for both purposes. The manifest spec takes a space-separated list;
 * Next's type allows only one purpose.
 */
const anyMaskable = "any maskable" as unknown as IconPurpose;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations({
    locale: defaultLocale,
    namespace: "Manifest",
  });
  return {
    id: "/",
    name: t("name"),
    short_name: t("shortName"),
    description: t("description"),
    lang: defaultLocale,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: backgroundColor,
    theme_color: themeColor,
    // The design system's app icon: full-bleed, the mark inside the maskable
    // safe zone.
    icons: [
      {
        src: "/icons/ambrie-app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: anyMaskable,
      },
      {
        src: "/icons/ambrie-app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: anyMaskable,
      },
    ],
  };
}
