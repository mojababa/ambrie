"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
} from "react";

import { Button } from "./button";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

/** Below `md`, where the app has its tab bar. */
const phoneQuery = "(width < 48rem)";

function onPhoneChange(onChange: () => void) {
  const phone = matchMedia(phoneQuery);
  phone.addEventListener("change", onChange);
  return () => phone.removeEventListener("change", onChange);
}

function useIsPhone(): boolean {
  return useSyncExternalStore(
    onPhoneChange,
    () => matchMedia(phoneQuery).matches,
    () => false,
  );
}

/**
 * A button opening a list's filters: under it, beside the list, or on a
 * phone in a sheet at the bottom of the screen, which covers the list.
 */
function FilterPanel({
  label,
  title,
  doneLabel,
  triggerRef,
  children,
}: {
  /** The button's content. */
  label: ReactNode;
  title: string;
  /** The button closing the sheet, saying what is behind it. */
  doneLabel: string;
  triggerRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(false);
  // Next.js keeps the page when it's left: it isn't to come back open.
  useLayoutEffect(() => () => setOpen(false), []);
  const trigger = <Button ref={triggerRef} variant="outline" />;

  if (phone) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={trigger}>{label}</DialogTrigger>
        <DialogPortal>
          <DialogOverlay />
          {/* No focus outline: it holds the controls, and isn't one. */}
          <DialogPrimitive.Popup
            data-slot="filter-panel"
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-panel border-t bg-surface-card text-body text-ink outline-none data-open:animate-in data-open:duration-motion-base data-open:ease-settle data-open:fade-in-0 motion-safe:data-open:slide-in-from-bottom data-closed:animate-out data-closed:duration-motion-fast data-closed:ease-exit data-closed:fade-out-0 motion-safe:data-closed:slide-out-to-bottom"
          >
            <DialogTitle className="px-space-4 pt-space-5 pb-space-3">
              {title}
            </DialogTitle>
            <div className="flex flex-col gap-space-5 overflow-y-auto overscroll-contain px-space-4 pt-space-1 pb-space-4">
              {children}
            </div>
            <div className="border-t px-space-4 pt-space-3 pb-[max(var(--space-3),env(safe-area-inset-bottom))]">
              <DialogClose render={<Button className="w-full" />}>
                {doneLabel}
              </DialogClose>
            </div>
          </DialogPrimitive.Popup>
        </DialogPortal>
      </Dialog>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger render={trigger}>{label}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="end"
          sideOffset={8}
          // Always under the button: taller than the room there, it scrolls.
          collisionAvoidance={{ side: "none", fallbackAxisSide: "none" }}
          className="z-50"
        >
          {/* No focus outline here either. */}
          <Popover.Popup
            data-slot="filter-panel"
            className="flex max-h-(--available-height) w-90 max-w-(--available-width) flex-col gap-space-5 overflow-y-auto overscroll-contain rounded-card-lg border bg-surface-card p-space-5 text-body text-ink shadow-toast outline-none data-open:animate-in data-open:duration-motion-base data-open:ease-settle data-open:fade-in-0 motion-safe:data-open:zoom-in-95 data-closed:animate-out data-closed:duration-motion-fast data-closed:ease-exit data-closed:fade-out-0 motion-safe:data-closed:zoom-out-95"
          >
            <Popover.Title className="font-heading text-title-md">
              {title}
            </Popover.Title>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export { FilterPanel };
