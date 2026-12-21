"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useSyncExternalStore } from "react";

import { toastCookie, waitingToast, type ToastKind } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** How long a toast stays before it leaves on its own, in ms. */
const showFor = 2800;
/** Its way out: the design system's `motion-fast`, in ms. */
const leaveFor = 150;

type Shown = { id: number; kind: ToastKind; leaving: boolean };

/** The toast showing, if any: one at a time. */
let shown: Shown | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows `next` in place of what's showing, and has it leave on its own. */
function setShown(next: Shown | null) {
  shown = next;
  clearTimeout(timer);
  if (next) {
    timer = setTimeout(
      () => setShown(next.leaving ? null : { ...next, leaving: true }),
      next.leaving ? leaveFor : showFor,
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
  document.cookie = `${toastCookie.name}=; Max-Age=0; Path=/; SameSite=Lax`;
  setShown({ id: (shown?.id ?? 0) + 1, kind, leaving: false });
}

const cookieStore = () =>
  "cookieStore" in window ? window.cookieStore : undefined;

/** One left by an action arrives with its response. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    cookieStore()?.addEventListener("change", showWaitingToast);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      cookieStore()?.removeEventListener("change", showWaitingToast);
    }
  };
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
    () => shown,
    () => null,
  );

  return (
    <>
      {/* Always there, so what appears in it is announced. Above the tab
          bar on phones; centred on the main column beside the sidebar. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-space-4 md:bottom-space-8 md:pl-sidebar"
      >
        {toast && (
          <p
            key={toast.id}
            data-slot="toast"
            className={cn(
              "rounded-pill bg-ink px-space-5 py-space-3 text-body font-medium text-ink-inverse shadow-toast",
              // Rises in and drops out; with reduced motion, only fades.
              toast.leaving
                ? "animate-out duration-motion-fast ease-exit fill-mode-forwards fade-out slide-out-to-bottom-4 motion-reduce:slide-out-to-bottom-0"
                : "animate-in duration-motion-base ease-settle fade-in slide-in-from-bottom-4 motion-reduce:slide-in-from-bottom-0",
            )}
          >
            {t(toast.kind)}
          </p>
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
