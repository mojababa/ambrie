"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { RefusalMessage } from "@/components/forms/inputs";
import { fieldStyle } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Where the browser's picker opens before a colour is picked. Choosing what
 * it opened with changes nothing, so it's a grey nobody would miss, not
 * black or white.
 */
const startingPoint = "#808081";

/**
 * A variant's colour, sent as `color`: blank until one is picked. A colour
 * input can't be empty, so the browser's own only picks, and a hidden input
 * holds what was picked.
 */
export function ColorPicker({
  defaultValue = "",
  error,
}: {
  /** The colour it has; blank when adding. */
  defaultValue?: string;
  /** Why the server refused what was sent in it, if it did: the message. */
  error?: string;
}) {
  const t = useTranslations("Inventory.color");
  const id = useId();
  const [picked, setPicked] = useState<string | null>(null);
  const color = picked ?? defaultValue;

  const input = useRef<HTMLInputElement>(null);
  const sent = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const { value, defaultValue, form } = input.current!;
    // Picked before the page was interactive, when nothing was listening. The
    // form around may read it at once too.
    if (value !== defaultValue) {
      sent.current!.value = value;
      setPicked(value);
    }
    // A form that went through is reset, for the next one to start afresh.
    const reset = () => setPicked(null);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  return (
    <div className="flex flex-col gap-space-2">
      <Label htmlFor={id}>{t("label")}</Label>
      <div className="flex flex-col gap-1.5">
        <div className="relative">
          <input
            ref={input}
            id={id}
            type="color"
            value={color || startingPoint}
            onChange={(event) => setPicked(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [error && `${id}-error`, !color && `${id}-empty`]
                .filter(Boolean)
                .join(" ") || undefined
            }
            className={cn(
              fieldStyle,
              "block h-control cursor-pointer p-1.5",
              // The browser draws the colour in a box of its own.
              "[&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-ink/20 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-ink/20 [&::-webkit-color-swatch-wrapper]:p-0",
              !color &&
                "[&::-moz-color-swatch]:opacity-0 [&::-webkit-color-swatch]:opacity-0",
            )}
          />
          {!color && (
            <span
              id={`${id}-empty`}
              className="pointer-events-none absolute inset-0 flex items-center px-3.5 text-base text-ink-muted md:text-body"
            >
              {t("empty")}
            </span>
          )}
        </div>
        <RefusalMessage id={`${id}-error`} error={error} />
      </div>
      <input ref={sent} type="hidden" name="color" value={color} />
    </div>
  );
}
