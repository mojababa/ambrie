import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MarkRemoving } from "@/components/ui/list-motion";

import { IconButton } from "./icon-button";

/**
 * Moves (to place `to`), duplicates or deletes (`intent`) what `fields`
 * name, e.g. its id, through an editor's shared action `arrange`, asking
 * first when given `confirm`. An icon alone, or with `boxed` an outlined
 * button, matching outlined Edit buttons, with the label shown beside the
 * icon when `labelled`.
 */
export function ArrangeButton({
  arrange,
  fields,
  intent,
  to,
  icon: Icon,
  label,
  disabled,
  confirm,
  boxed = false,
  labelled = false,
}: {
  arrange: (form: FormData) => void;
  fields: Record<string, string>;
  intent: "move" | "duplicate" | "delete";
  to?: number;
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  confirm?: string;
  boxed?: boolean;
  labelled?: boolean;
}) {
  const button = {
    type: "submit",
    disabled,
    onClick: (event: React.MouseEvent) => {
      if (confirm && !window.confirm(confirm)) event.preventDefault();
    },
  } as const;
  return (
    <form action={arrange} className="contents">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input type="hidden" name="intent" value={intent} />
      {to !== undefined && <input type="hidden" name="to" value={to} />}
      {/* In a ListMotion list, what is deleted fades where it was. */}
      <MarkRemoving intent="delete" />
      {!boxed ? (
        <IconButton
          icon={Icon}
          label={label}
          className={intent === "delete" ? "text-error" : undefined}
          {...button}
        />
      ) : labelled ? (
        <Button
          variant={intent === "delete" ? "destructive" : "outline"}
          {...button}
        >
          <Icon aria-hidden />
          {label}
        </Button>
      ) : (
        <IconButton icon={Icon} label={label} variant="outline" {...button} />
      )}
    </form>
  );
}
