"use client";

import Form from "next/form";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { cardStyle } from "@/components/ui/styles";
import {
  periodChoices,
  type PeriodChoice,
  type ResolvedPeriod,
} from "@/lib/periods";
import { cn } from "@/lib/utils";

/**
 * The reports' period, as a GET form: the URL holds it, so a report can be
 * bookmarked. A custom range starts from the days shown.
 */
export function PeriodPicker({ current }: { current: ResolvedPeriod }) {
  const t = useTranslations("Finances.reports");
  const [choice, setChoice] = useState(current.choice);

  return (
    <Form
      action="/finances"
      className={cn(
        cardStyle,
        "flex flex-wrap items-end gap-space-3 p-space-4",
      )}
    >
      <div className="flex flex-col gap-space-2">
        <Label htmlFor="report-period">{t("period")}</Label>
        <NativeSelect
          id="report-period"
          name="period"
          value={choice}
          onChange={(event) => setChoice(event.target.value as PeriodChoice)}
        >
          {periodChoices.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {t(`periods.${option}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {choice === "custom" && (
        <>
          <div className="flex flex-col gap-space-2">
            <Label htmlFor="report-from">{t("from")}</Label>
            <Input
              id="report-from"
              type="date"
              name="from"
              required
              defaultValue={current.from}
            />
          </div>
          <div className="flex flex-col gap-space-2">
            <Label htmlFor="report-to">{t("to")}</Label>
            <Input
              id="report-to"
              type="date"
              name="to"
              required
              defaultValue={current.to}
            />
          </div>
        </>
      )}
      <Button type="submit" variant="outline">
        {t("show")}
      </Button>
    </Form>
  );
}
