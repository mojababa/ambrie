import { useFormatter } from "next-intl";

import { cn } from "@/lib/utils";
import type { CategoryField } from "@/server/inventory/categories";

/**
 * A variant's details in one line: "Alize · DK · Size in mm 3.5". Text says
 * what it is by itself, so its field's name is for assistive technology
 * only; a number needs it. Numbers are in the locale.
 */
export function FieldValues({
  fields,
  values,
  className,
}: {
  fields: CategoryField[];
  values: Record<string, string>;
  className?: string;
}) {
  const format = useFormatter();
  const shown = fields.filter((field) => values[field.id]);
  if (!shown.length) return null;
  return (
    <dl className={cn("text-small break-words text-ink-muted", className)}>
      {shown.map((field) => (
        <div key={field.id} className="inline not-last:after:content-['_·_']">
          <dt className={field.kind === "number" ? "inline" : "sr-only"}>
            {field.name}{" "}
          </dt>
          <dd className="inline">
            {field.kind === "number"
              ? format.number(Number(values[field.id]))
              : values[field.id]}
          </dd>
        </div>
      ))}
    </dl>
  );
}
