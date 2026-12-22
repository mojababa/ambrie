import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { linkPreview } from "@/components/public/link-preview/link-preview";
import { isLocale, locales } from "@/i18n/config";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * The link preview in each language, drawn at build time; the root layout's
 * metadata points to it. Not an `opengraph-image` file, because its address
 * would have no extension, so the proxy would take it for a page, and its alt
 * text couldn't be translated without another address part.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/[locale]/link-preview.png">,
) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: "LinkPreview" });
  return new Response(
    await linkPreview({ tagline: t("tagline"), body: t("body") }),
    { headers: { "Content-Type": "image/png" } },
  );
}
