"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

/**
 * Wraps a list that makers add to and remove from where it is, with
 * whatever shows in its place while it's empty: an item added rises into
 * place, and one being removed fades where it was (the design system's
 * `ab-enter` and `ab-remove`; the rules are in globals.css). Mark each item
 * `data-list-item`, and an item being removed `data-removing`, or the
 * element inside it that starts the removal.
 *
 * Items there as the list arrives, with the page or a kept page shown
 * again, don't move: the list only takes new ones once it has been drawn.
 */
function ListMotion({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    // Two frames: the items there now have been drawn by then.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        list.dataset.ready = "";
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      delete list.dataset.ready;
    };
  }, []);
  return (
    <div ref={ref} data-slot="list-motion" className="contents">
      {children}
    </div>
  );
}

/**
 * Inside a form in a `ListMotion` item: marks the item as being removed
 * while the form is sent with the intent `intent` (its submit button's
 * value), so that it fades where it was.
 */
function MarkRemoving({ intent }: { intent: string }) {
  const { pending, data } = useFormStatus();
  return pending && data?.get("intent") === intent ? (
    <span data-removing hidden />
  ) : null;
}

export { ListMotion, MarkRemoving };
