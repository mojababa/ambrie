import "server-only";

import { cookies } from "next/headers";

import { toastCookie, type ToastKind } from "@/lib/toast";

/**
 * Leaves a toast for the page the browser is on, or redirected to, to show
 * once. Only from a server action, before it returns or redirects.
 */
export async function leaveToast(kind: ToastKind) {
  (await cookies()).set(toastCookie.name, kind, {
    path: "/",
    maxAge: toastCookie.maxAge,
    sameSite: "lax",
    // The page reads it, and deletes it once shown.
    httpOnly: false,
  });
}
