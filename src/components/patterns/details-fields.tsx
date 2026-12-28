import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import type { FormState } from "@/app/[locale]/(app)/patterns/actions";
import type { SentForm } from "@/components/app/use-sent-values";
import { LabeledInput } from "@/components/forms/inputs";
import { inputMessages } from "@/components/forms/refused-inputs";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { inputGridStyle } from "@/components/ui/styles";
import { editableNumber } from "@/lib/money";
import { hoursDigits, patternDifficulties } from "@/lib/patterns";
import type { Pattern } from "@/server/patterns/patterns";

/** What a pattern's details are, as their inputs start from them. */
export type PatternDetails = Pick<
  Pattern,
  "name" | "difficulty" | "estimatedHours"
>;

/**
 * The inputs of a pattern's name, difficulty and hours, in a form keyed by
 * `sent.key`: they start from what it sent, once refused, else `pattern`.
 */
export function DetailsFields({
  pattern,
  state,
  sent,
}: {
  pattern?: PatternDetails;
  /** The form's, for why its inputs were refused. */
  state: FormState;
  sent: SentForm;
}) {
  const t = useTranslations("Patterns");
  const tError = useTranslations("Patterns.errors");
  const tMarker = useTranslations("Forms.markers");
  const locale = useLocale();
  const messages = inputMessages(state.fieldErrors, tError);
  const difficultyId = useId();
  const hours = pattern?.estimatedHours ?? null;

  return (
    <>
      <LabeledInput
        label={t("pattern.name")}
        name="name"
        placeholder={t("pattern.namePlaceholder")}
        defaultValue={sent.value("name") ?? pattern?.name}
        error={messages.name}
        required
      />
      <div className={inputGridStyle}>
        <div className="flex flex-col gap-space-2">
          <Label htmlFor={difficultyId}>{t("pattern.difficulty")}</Label>
          <NativeSelect
            id={difficultyId}
            name="difficulty"
            defaultValue={sent.value("difficulty") ?? pattern?.difficulty ?? ""}
            className="w-full"
          >
            <NativeSelectOption value="">
              {t("pattern.noDifficulty")}
            </NativeSelectOption>
            {patternDifficulties.map((difficulty) => (
              <NativeSelectOption key={difficulty} value={difficulty}>
                {t(`difficulties.${difficulty}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <LabeledInput
          label={t("pattern.estimatedHours")}
          hint={t("pattern.estimatedHoursHint")}
          name="estimatedHours"
          number={{ marker: tMarker("hours"), example: 6.5 }}
          defaultValue={
            sent.value("estimatedHours") ??
            (hours === null
              ? undefined
              : editableNumber(hours, locale, { max: hoursDigits }))
          }
          error={messages.estimatedHours}
        />
      </div>
    </>
  );
}
