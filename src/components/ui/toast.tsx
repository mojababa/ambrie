"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useSyncExternalStore } from "react";

import { toastCookie, waitingToast, type ToastKind } from "@/lib/toast";
import { cn } from "@/lib/utils";

import { FinishedMoment } from "./finished-moment";

/** How long a toast stays before it leaves on its own. */
const showMs = 2800;
/** Its way out: the design system's `motion-fast`. */
const leaveMs = 150;

type Toast = { id: number; kind: ToastKind; leaving: boolean };

/** The toast showing, if any: one at a time. */
let showing: Toast | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows `next` in place of the toast showing, and has it leave on its own. */
function replaceToast(next: Toast | null) {
  showing = next;
  clearTimeout(timer);
  if (next) {
    timer = setTimeout(
      () => replaceToast(next.leaving ? null : { ...next, leaving: true }),
      next.leaving ? leaveMs : showMs,
    );
  }
  for (const listener of listeners) listener();
}

/**
 * Shows the toast a server action left (see `leaveToast`), if any, taking
 * it so it shows once.
 */
function showWaitingToast() {
  const kind = waitingToast(document.cookie);
  if (!kind) return;
  const { name, path, sameSite } = toastCookie;
  document.cookie = `${name}=; Max-Age=0; Path=${path}; SameSite=${sameSite}`;
  replaceToast({ id: (showing?.id ?? 0) + 1, kind, leaving: false });
}

/**
 * When a cookie changes, as one left by an action arrives with its
 * response. Every tab hears it: only the one in view takes it.
 */
function onCookieChange() {
  if (document.visibilityState === "visible") showWaitingToast();
}

const cookieChanges = () =>
  "cookieStore" in window ? window.cookieStore : undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    cookieChanges()?.addEventListener("change", onCookieChange);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      cookieChanges()?.removeEventListener("change", onCookieChange);
    }
  };
}

/**
 * Shows the toast a form's action left as soon as its `state` comes back:
 * for a form that saves where it is, without redirecting, in a browser
 * that can't watch cookies change. (One that redirects never comes back:
 * its toast shows on arrival.) Safe on a kept page shown again: by then
 * the toast is taken.
 */
export function useToastAfter(state: unknown) {
  useEffect(() => showWaitingToast(), [state]);
}

/**
 * Shows the toasts server actions leave, one at a time at the bottom
 * centre: a new one replaces the one showing. Announced politely. It lives
 * once, in the app's layout, outside the pages: a page shown again (kept
 * pages are hidden, not unmounted, and their effects run again) never
 * shows a toast again, as each is taken when shown.
 */
export function Toaster() {
  const t = useTranslations("Toast");
  const toast = useSyncExternalStore(
    subscribe,
    () => showing,
    () => null,
  );

  return (
    <>
      {/* Always there, so what appears in it is announced. Clear of the
          tab bar (`min-h-14` and padding) on phones; centred on the main
          column beside the sidebar. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-space-4 md:bottom-space-8 md:pl-sidebar print:hidden"
      >
        {toast && (
          <div
            key={toast.id}
            className={cn(
              "relative flex flex-col items-center gap-space-3",
              // Rises in and drops out; with reduced motion, only fades.
              toast.leaving
                ? "animate-out duration-motion-fast ease-exit fill-mode-forwards fade-out slide-out-to-bottom-4 motion-reduce:slide-out-to-bottom-0"
                : "animate-in duration-motion-base ease-settle fade-in slide-in-from-bottom-4 motion-reduce:slide-in-from-bottom-0",
            )}
          >
            {toast.kind === "finished" && <FinishedMoment />}
            <p
              data-slot="toast"
              className="relative rounded-pill bg-ink px-space-5 py-space-3 text-body font-medium text-ink-inverse shadow-toast"
            >
              {t(toast.kind)}
            </p>
          </div>
        )}
      </div>
      <Suspense>
        <ShowOnArrival />
      </Suspense>
    </>
  );
}

/**
 * On arrival: after a full page load (a form sent before hydrating), and
 * after each navigation, where a browser can't watch cookies change.
 */
function ShowOnArrival() {
  const pathname = usePathname();
  useEffect(() => showWaitingToast(), [pathname]);
  return null;
}
