"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  use,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** The guard of the page that's shown, if it has one. */
let guard: { holds: () => boolean; ask: (go: () => void) => void } | null =
  null;

/** What leaves the page once the user agrees. */
type Leaving = {
  go: () => void;
  /** Whether `go` sets off the guard again, and is to be let through. */
  letThrough: boolean;
};

/**
 * Leaves the page with `go`, asking first if it's guarded: for buttons that
 * lead away. Links, Back, reloading and closing the tab ask by themselves.
 */
export function beforeLeaving(go: () => void) {
  if (guard?.holds()) guard.ask(go);
  else go();
}

const TimesLeft = createContext(0);

/**
 * A key for what a `LeaveGuard` asks about. It changes when the page is left
 * without saving: pages left are kept for the way back, with all that was
 * typed, so what's to be dropped has to start afresh.
 */
export const useLeaveKey = () => use(TimesLeft);

/**
 * Asks before the page around it is left while `isUnsaved`. It's asked only
 * then, so it can look at what's typed as it is.
 */
export function LeaveGuard({
  isUnsaved,
  children,
}: {
  isUnsaved: () => boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Forms.leave");
  const stayRef = useRef<HTMLButtonElement>(null);
  /** How to go on leaving, while the question is open. */
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [timesLeft, setTimesLeft] = useState(0);
  /** Whether the last answer was to leave, and nothing was typed since. */
  const agreed = useRef(false);
  /** Whether the page is on its way out, with nothing more to ask. */
  const passing = useRef(false);
  const holds = useEffectEvent(() => !passing.current && isUnsaved());

  // Runs whenever the page is shown, and is undone whenever it's left.
  useLayoutEffect(() => {
    function ask(go: () => void, { letThrough = false } = {}) {
      agreed.current = false;
      setLeaving({ go, letThrough });
    }

    // Before Next.js hears of the click, and for every link on the page.
    function onClick(event: MouseEvent) {
      const link = leavingLink(event);
      if (!link || !holds()) return;
      event.preventDefault();
      event.stopPropagation();
      ask(() => link.click(), { letThrough: true });
    }
    // Back and Forward, where the browser has the Navigation API. It may let
    // them through unasked, so that no page can trap the user: when they go
    // back again without doing anything on the page in between. What was typed
    // is then still there on return.
    function onNavigate(event: NavigateEvent) {
      if (event.navigationType !== "traverse" || !event.cancelable) return;
      const { url, key } = event.destination;
      if (!isElsewhere(new URL(url).pathname) || !holds()) return;
      event.preventDefault();
      ask(() => window.navigation.traverseTo(key), { letThrough: true });
    }
    // The browser asks this one, in its own words.
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (holds()) event.preventDefault();
    }
    const onInput = () => {
      agreed.current = false;
      passing.current = false;
    };
    const shown = { holds: () => holds(), ask };
    const navigation = "navigation" in window ? window.navigation : undefined;

    window.addEventListener("click", onClick, { capture: true });
    window.addEventListener("input", onInput);
    window.addEventListener("beforeunload", onBeforeUnload);
    navigation?.addEventListener("navigate", onNavigate);
    guard = shown;
    return () => {
      window.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("input", onInput);
      window.removeEventListener("beforeunload", onBeforeUnload);
      navigation?.removeEventListener("navigate", onNavigate);
      // The next page's may be there already.
      if (guard === shown) guard = null;
      setLeaving(null);
      if (agreed.current) setTimesLeft((times) => times + 1);
      agreed.current = false;
      passing.current = false;
    };
  }, []);

  return (
    <>
      <TimesLeft value={timesLeft}>{children}</TimesLeft>
      <Dialog
        open={leaving !== null}
        onOpenChange={(open) => {
          if (!open) setLeaving(null);
        }}
      >
        <DialogContent showCloseButton={false} initialFocus={stayRef}>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("body")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={() => {
                if (!leaving) return;
                agreed.current = true;
                // A button's action may fail, and the page stay: it's guarded
                // until it's left.
                passing.current = leaving.letThrough;
                setLeaving(null);
                leaving.go();
              }}
            >
              {t("leave")}
            </Button>
            <DialogClose ref={stayRef} render={<Button variant="outline" />}>
              {t("stay")}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * The link that `event` follows to another page of the app in this tab, if
 * it does.
 */
function leavingLink(event: MouseEvent): HTMLAnchorElement | undefined {
  if (event.button || event.metaKey || event.ctrlKey) return undefined;
  if (event.shiftKey || event.altKey || event.defaultPrevented)
    return undefined;
  const link =
    event.target instanceof Element &&
    event.target.closest<HTMLAnchorElement>("a[href]");
  if (!link || link.hasAttribute("download")) return undefined;
  if (link.target && link.target !== "_self") return undefined;
  return link.origin === window.location.origin && isElsewhere(link.pathname)
    ? link
    : undefined;
}

/** Whether `pathname` is another page: this one's address may change. */
const isElsewhere = (pathname: string) => pathname !== window.location.pathname;
