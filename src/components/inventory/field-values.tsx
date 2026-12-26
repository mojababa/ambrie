import { useFormatter } from "next-intl";

import type { CategoryField } from "@/server/inventory/categories";

type FieldValuesProps = {
  fields: CategoryField[];
  values: Record<string, string>;
};

/** The fields that have a value, with it, numbers in the locale. */
function useShownFields({ fields, values }: FieldValuesProps) {
  const format = useFormatter();
  return fields
    .filter((field) => values[field.id])
    .map((field) => ({
      ...field,
      value:
        field.kind === "number"
          ? format.number(Number(values[field.id]))
          : values[field.id],
    }));
}

/** Before a value that doesn't stand alone, a number; else only read out. */
function FieldName({ field }: { field: CategoryField }) {
  return (
    <dt className={field.kind === "text" ? "sr-only" : "inline"}>
      {field.name}{" "}
    </dt>
  );
}

/**
 * A variant's details as small labels, on a card: "Alize", "Size in mm 3.5".
 * The field names of texts are for assistive technology only.
 */
export function FieldLabels(props: FieldValuesProps) {
  const shown = useShownFields(props);
  if (!shown.length) return null;
  return (
    <dl className="flex flex-wrap gap-1.5">
      {shown.map((field) => (
        <div
          key={field.id}
          className="max-w-full rounded-pill bg-surface-track px-2.5 py-[3px] text-caption font-medium break-words"
        >
          <FieldName field={field} />
          <dd className="inline">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A variant's details on one line, in a list: "Alize · Size in mm 3.5". As
 * on a card, the field names of texts are for assistive technology only.
 */
export function FieldLine(props: FieldValuesProps) {
  const shown = useShownFields(props);
  if (!shown.length) return null;
  return (
    <dl className="break-words">
      {shown.map((field, index) => (
        <div key={field.id} className="inline">
          <FieldName field={field} />
          <dd className="inline">
            {field.value}
            {index < shown.length - 1 && <span aria-hidden> · </span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A variant's details on its page, each value under its field's name. */
export function FieldFacts({
  empty,
  ...props
}: FieldValuesProps & {
  /** What it says when no field has a value. */
  empty: string;
}) {
  const shown = useShownFields(props);
  if (!shown.length) return <p className="text-ink-muted">{empty}</p>;
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-space-6">
      {shown.map((field) => (
        <div key={field.id} className="min-w-0 border-t py-2.5">
          <dt className="text-caption text-ink-muted">{field.name}</dt>
          <dd className="font-medium break-words">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}
