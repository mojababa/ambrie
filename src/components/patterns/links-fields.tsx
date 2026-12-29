import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import type { FormState } from "@/app/[locale]/(app)/patterns/actions";
import type { PatternError } from "@/app/[locale]/(app)/patterns/errors";
import type { SentForm } from "@/components/app/use-sent-values";
import { CheckedInput } from "@/components/forms/inputs";
import { useRefusedRows } from "@/components/forms/refused-inputs";
import { Button } from "@/components/ui/button";
import { Legend } from "@/components/ui/label";
import type { PatternLink } from "@/server/patterns/patterns";

import { IconButton } from "./icon-button";

type LinkRow = {
  key: string;
  url: string;
  label: string;
  /** Why the server refused its address, if it did. */
  error?: PatternError;
};

let nextKey = 0;
const newRow = (): LinkRow => ({ key: `new-${nextKey++}`, url: "", label: "" });

/**
 * A pattern's links as rows to add, change, reorder and remove, in a form
 * keyed by `sent.key`. They are sent as parallel `linkUrl` and `linkLabel`
 * lists in display order; a refused address is keyed by its row
 * (`linkUrl.<row>`), and its refusal stays with the row as rows move.
 */
export function LinksFields({
  links,
  state,
  sent,
  pending,
  children,
}: {
  /** What the rows start from, unless the form was refused. */
  links: PatternLink[];
  /** The form's, for why addresses were refused. */
  state: FormState;
  sent: SentForm;
  /** Whether the form is being sent: the rows wait, so nothing typed is lost. */
  pending: boolean;
  /** Beside the button that adds a row: the form's own. */
  children: ReactNode;
}) {
  const t = useTranslations("Patterns.pattern");
  const tError = useTranslations("Patterns.errors");
  const [rows, setRows] = useRefusedRows(state, "linkUrl", (): LinkRow[] => {
    if (sent.refused) {
      const labels = sent.all("linkLabel");
      return sent.all("linkUrl").map((url, index) => ({
        ...newRow(),
        url,
        label: labels[index] ?? "",
      }));
    }
    return links.length
      ? links.map(({ id, url, label }) => ({ key: id, url, label }))
      : [newRow()];
  });

  function update(index: number, change: Partial<LinkRow>) {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));
  }
  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setRows(next);
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-space-3">
      <Legend>{t("links")}</Legend>
      <p className="text-caption text-ink-muted">{t("linksHint")}</p>
      <ul className="flex flex-col gap-space-3">
        {rows.map((row, index) => (
          <li key={row.key} className="flex flex-wrap items-start gap-space-2">
            <CheckedInput
              name="linkUrl"
              type="text"
              inputMode="url"
              autoComplete="url"
              aria-label={t("linkUrl")}
              placeholder={t("linkUrl")}
              value={row.url}
              onChange={(event) => update(index, { url: event.target.value })}
              readOnly={pending}
              error={row.error && tError(row.error)}
              className="min-w-56 flex-[2]"
            />
            <CheckedInput
              name="linkLabel"
              aria-label={t("linkLabel")}
              placeholder={t("linkLabel")}
              value={row.label}
              onChange={(event) => update(index, { label: event.target.value })}
              readOnly={pending}
              className="min-w-40 flex-1"
            />
            <div className="flex">
              <IconButton
                icon={ArrowUp}
                label={t("moveUp")}
                disabled={pending || index === 0}
                onClick={() => move(index, -1)}
              />
              <IconButton
                icon={ArrowDown}
                label={t("moveDown")}
                disabled={pending || index === rows.length - 1}
                onClick={() => move(index, 1)}
              />
              <IconButton
                icon={X}
                label={t("removeLink")}
                disabled={pending}
                onClick={() => setRows(rows.filter((_, i) => i !== index))}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-space-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setRows([...rows, newRow()])}
        >
          <Plus aria-hidden />
          {t("addLink")}
        </Button>
        {children}
      </div>
    </fieldset>
  );
}
