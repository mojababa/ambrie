"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

import { appSections, isInSection } from "@/lib/app-sections";
import { cn } from "@/lib/utils";

import { SectionIcon } from "./section-icon";

type IsCurrent = (href: string) => boolean;

function useIsCurrent(): IsCurrent {
  const pathname = usePathname();
  return (href) => isInSection(pathname, href);
}

const noneCurrent: IsCurrent = () => false;

// The navigation marks the current section, which needs the URL. On pages
// with a dynamic segment (e.g. /inventory/items/[id]) the URL is only known
// at request time, so each navigation prerenders unmarked and the marked one
// streams in (see usePathname with Cache Components in the Next.js docs).

/**
 * The current section is a solid rose row (or tab) with `on-accent` text;
 * hovering the others tints them.
 */
const currentSectionStyle =
  "aria-[current=page]:bg-rose aria-[current=page]:text-on-accent not-aria-[current=page]:hover:bg-surface-track";

/** Desktop: every section in the sidebar, as the design system's NavItem. */
export function AppSidebarNav() {
  return (
    <Suspense fallback={<SidebarNav isCurrent={noneCurrent} />}>
      <CurrentSidebarNav />
    </Suspense>
  );
}

function CurrentSidebarNav() {
  return <SidebarNav isCurrent={useIsCurrent()} />;
}

function SidebarNav({ isCurrent }: { isCurrent: IsCurrent }) {
  const t = useTranslations("AppNav");
  return (
    <nav aria-label={t("label")}>
      <ul className="flex flex-col gap-space-1">
        {appSections.map(({ key, href }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className={cn(
                "flex min-h-control items-center gap-space-3 rounded-md px-space-3 text-body font-medium text-ink transition-colors duration-motion-fast ease-settle",
                currentSectionStyle,
              )}
            >
              <SectionIcon section={key} />
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Mobile: a bottom tab bar. Settings lives in the top bar instead. */
export function AppTabBarNav() {
  return (
    <Suspense fallback={<TabBarNav isCurrent={noneCurrent} />}>
      <CurrentTabBarNav />
    </Suspense>
  );
}

function CurrentTabBarNav() {
  return <TabBarNav isCurrent={useIsCurrent()} />;
}

function TabBarNav({ isCurrent }: { isCurrent: IsCurrent }) {
  const t = useTranslations("AppNav");
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-10 border-t bg-surface-sidebar pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-6 gap-space-1 p-space-1">
        {appSections
          .filter(({ key }) => key !== "settings")
          .map(({ key, href }) => (
            <li key={key}>
              <Link
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-space-1 rounded-md px-0.5 text-caption font-medium text-ink transition-colors duration-motion-fast ease-settle",
                  currentSectionStyle,
                )}
              >
                <SectionIcon section={key} className="size-5" />
                <span className="max-w-full truncate">{t(key)}</span>
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  );
}

export function SettingsLink() {
  return (
    <Suspense fallback={<SettingsIconLink isCurrent={noneCurrent} />}>
      <CurrentSettingsLink />
    </Suspense>
  );
}

function CurrentSettingsLink() {
  return <SettingsIconLink isCurrent={useIsCurrent()} />;
}

function SettingsIconLink({ isCurrent }: { isCurrent: IsCurrent }) {
  const t = useTranslations("AppNav");
  return (
    <Link
      href="/settings"
      aria-label={t("settings")}
      aria-current={isCurrent("/settings") ? "page" : undefined}
      className={cn(
        "inline-flex size-control items-center justify-center rounded-pill text-ink transition-colors duration-motion-fast ease-settle",
        currentSectionStyle,
      )}
    >
      <SectionIcon section="settings" className="size-5" />
    </Link>
  );
}
