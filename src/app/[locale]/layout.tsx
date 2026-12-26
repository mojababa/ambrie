import { LucideProvider } from "lucide-react";
import type { Metadata, Viewport } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { linkPreviewSize } from "@/components/public/link-preview/size";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { InlineScript } from "@/components/theme/inline-script";
import { ThemeWatcher } from "@/components/theme/theme-watcher";
import { isLocale, locales } from "@/i18n/config";
import { themeColor } from "@/lib/brand";
import { inventoryViewScript } from "@/lib/inventory-view";
import { themeScript } from "@/lib/theme";
import { appBaseUrl } from "@/server/app-url";

import "../globals.css";

// Serbian's č, ć, đ, š and ž are in latin-ext.
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin", "latin-ext"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
});

// Every page is prerendered once per locale; the proxy picks which one a
// visitor gets (see src/i18n/request.ts).
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  const tPreview = await getTranslations("LinkPreview");
  return {
    metadataBase: new URL(appBaseUrl()),
    title: { default: t("title"), template: t("titleTemplate") },
    description: t("description"),
    applicationName: t("title"),
    appleWebApp: {
      capable: true,
      title: t("title"),
      statusBarStyle: "default",
    },
    // Titles and descriptions follow each page's own. A page that sets its
    // own `openGraph` replaces all of this, the image included.
    openGraph: {
      type: "website",
      images: [
        {
          url: `/${await localeParam()}/link-preview.png`,
          ...linkPreviewSize,
          alt: `${t("title")}: ${tPreview("tagline")}`,
        },
      ],
    },
  };
}

export const viewport: Viewport = {
  themeColor,
};

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const locale = await localeParam();
  // Reached only by asking for /<unknown>/… directly: the proxy never does.
  if (!isLocale(locale)) notFound();
  return (
    <html
      lang={locale}
      className={`${outfit.variable} ${dmSans.variable} h-full antialiased`}
      // The scripts below add to it before React hydrates.
      suppressHydrationWarning
    >
      <head>
        {/* The theme and the Inventory's view are chosen on each device, so
            the server can't render them: setting them here, before first
            paint, keeps pages static. */}
        <InlineScript html={themeScript} />
        <InlineScript html={inventoryViewScript} />
      </head>
      <body className="flex min-h-full flex-col">
        {/* The design system's stroke, for every Lucide icon. */}
        <LucideProvider strokeWidth={1.8}>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </LucideProvider>
        <ServiceWorkerRegistration />
        <ThemeWatcher />
      </body>
    </html>
  );
}
