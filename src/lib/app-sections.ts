import { isLocale } from "@/i18n/config";

/** The sections of the logged-in app, in navigation order. */
export const appSections = [
  { key: "home", href: "/home" },
  { key: "inventory", href: "/inventory" },
  { key: "patterns", href: "/patterns" },
  { key: "projects", href: "/projects" },
  { key: "offers", href: "/offers" },
  { key: "finances", href: "/finances" },
  { key: "settings", href: "/settings" },
] as const;

export type AppSection = (typeof appSections)[number];

/**
 * Whether the page at `pathname` belongs to the section at `href`: its own
 * page or one under it. Pages are prerendered under the hidden `[locale]`
 * segment the proxy rewrites to, and that's the path they see there, while
 * the browser sees the URL without it: the segment is ignored, so both mark
 * the same section.
 */
export function isInSection(pathname: string, href: string) {
  const [, first, ...rest] = pathname.split("/");
  const path = isLocale(first) ? `/${rest.join("/")}` : pathname;
  return path === href || path.startsWith(`${href}/`);
}
