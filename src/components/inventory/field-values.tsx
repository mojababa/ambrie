import { useFormatter } from "next-intl";

import type { CategoryField } from "@/server/inventory/categories";

/**
 * A variant's details in one line: "Brand Alize · Size in mm 3.5", numbers
 * in the locale. On a card (`compact`), "Alize · Size in mm 3.5": there, the
 * field names of texts are for assistive technology only.
 */
export function FieldValues({
  fields,
  values,
  compact = false,
}: {
  fields: CategoryField[];
  values: Record<string, string>;
  compact?: boolean;
}) {
  const format = useFormatter();
  const shown = fields.filter((field) => values[field.id]);
  if (!shown.length) return null;
  return (
    <dl className="text-small break-words text-ink-muted">
      {shown.map((field) => (
        <div key={field.id} className="inline not-last:after:content-['_·_']">
          <dt
            className={compact && field.kind === "text" ? "sr-only" : "inline"}
          >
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
