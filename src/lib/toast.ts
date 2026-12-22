// A toast confirms what a server action did. The action leaves it in a
// short-lived cookie, read once by the page the browser is on, or arrives
// on, when it redirects (see `Toaster`). A cookie rather than a search
// param or the action's return value: it survives a redirect, and once
// read it is gone, so a page shown again (back, forward, or kept and
// revisited) never shows it again.

/** What a toast can say, by its message key in `Toast`. */
export const toastKinds = ["saved", "removed", "finished"] as const;

export type ToastKind = (typeof toastKinds)[number];

export const toastCookie = {
  name: "toast",
  /** Seconds: long enough for a slow redirect, short enough to be stale. */
  maxAge: 60,
  path: "/",
  sameSite: "lax",
} as const;

const isToastKind = (value: string): value is ToastKind =>
  (toastKinds as readonly string[]).includes(value);

/** The toast waiting in `cookies` (as `document.cookie` lists them), if any. */
export function waitingToast(cookies: string): ToastKind | null {
  for (const cookie of cookies.split(";")) {
    const [name, value = ""] = cookie.trim().split("=");
    if (name === toastCookie.name && isToastKind(value)) return value;
  }
  return null;
}
