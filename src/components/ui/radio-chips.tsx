import { useId } from "react";

import { RefusalMessage } from "@/components/forms/inputs";
import { cn } from "@/lib/utils";

import { chipStyle } from "./filter-chips";

/**
 * A single choice in a form, as pills: radio buttons sent as `name`. None is
 * chosen without a `defaultValue`.
 */
function RadioChips({
  label,
  name,
  defaultValue,
  options,
  error,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  options: { value: string; label: string }[];
  /** Why the server refused what was chosen, if it did: the message. */
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className="flex min-w-0 flex-col"
    >
      <legend className="mb-space-2 text-small leading-none font-semibold">
        {label}
      </legend>
      <div className="flex flex-wrap gap-space-2">
        {options.map((option) => (
          <label
            key={option.value}
            data-slot="radio-chip"
            className={cn(
              chipStyle,
              "relative flex min-w-0 items-center has-checked:border-lavender has-checked:bg-lavender has-checked:text-on-accent",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === defaultValue}
              // Unseen, over the whole pill, which shows its state.
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span className="min-w-0 break-words">{option.label}</span>
          </label>
        ))}
      </div>
      <RefusalMessage id={`${id}-error`} error={error} className="mt-1.5" />
    </fieldset>
  );
}

export { RadioChips };
