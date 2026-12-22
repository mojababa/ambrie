import "server-only";

import { cookies } from "next/headers";

import { toastCookie, type ToastKind } from "@/lib/toast";

/**
 * Leaves a toast for the page the browser is on, or redirected to, to show
 * once. Only from a server action, before it returns or redirects.
 */
export async function leaveToast(kind: ToastKind) {
  const { name, ...attributes } = toastCookie;
  // Not httpOnly: the page reads it, and deletes it once shown.
  (await cookies()).set(name, kind, { ...attributes, httpOnly: false });
}
