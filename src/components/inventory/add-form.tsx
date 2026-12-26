"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  addToInventoryAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { LabeledInput, moneyHints } from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { RadioChips } from "@/components/ui/radio-chips";
import { linkStyle } from "@/components/ui/styles";
import { Textarea } from "@/components/ui/textarea";
import type { Currency } from "@/lib/currencies";
import { today } from "@/lib/dates";
import { sameName, variantToName } from "@/lib/materials";
import { editableNumber } from "@/lib/money";
import { sentValues, type SentValues } from "@/lib/sent-values";
import { isItemUnit, quantityDigits, type ItemUnit } from "@/lib/units";
import type { MaterialToAddTo } from "@/server/inventory/adding";
import type { Category } from "@/server/inventory/categories";

import { AddPreview } from "./add-preview";
import { ColorPicker } from "./color-picker";
import { FieldInputs, sentFieldValues } from "./field-inputs";
import { InventoryFormError } from "./form-status";
import { SkeinSizeInputs, UnitSelect } from "./measure-inputs";
import { Panel } from "./panel";

const initialState: FormState = { error: null };

/**
 * Adds to the inventory: a material, with its first variant, or, once its
 * name is one the maker has in the category, another variant of that one. A
 * preview shows the card it will get.
 */
export function AddForm({
  categories,
  materials,
  suggestions,
  currency,
  categoryId,
  addTo,
}: {
  /** The active ones: at least one. */
  categories: Category[];
  /** The active materials in them. */
  materials: MaterialToAddTo[];
  /** Field values already in use, by field id. */
  suggestions: Record<string, string[]>;
  currency: Currency;
  /** The category it starts with, if any. */
  categoryId?: string;
  /** The material it was opened to add a variant to, if any. */
  addTo?: MaterialToAddTo;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  const [state, action, pending] = useSaveAction(
    addToInventoryAction,
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = inputMessages(
    state.fieldErrors,
    useTranslations("Inventory.errors"),
  );
  const dateRef = useRef<HTMLInputElement>(null);
  const datalistId = useId();
  const notesId = useId();

  const { typed, onChange } = useTyped(formRef, () => {
    const start: SentValues = {};
    if (categoryId) start.categoryId = [categoryId];
    if (addTo) start.name = [addTo.name];
    return sent.values ?? start;
  });
  const value = (name: string) => typed[name]?.[0] ?? "";

  const category = categories.find(({ id }) => id === value("categoryId"));
  const known = materials.filter((each) => each.categoryId === category?.id);
  const named = known.filter(({ name }) => sameName(name, value("name")));
  // Of several with the name, the one asked for, or else the oldest.
  const material = named.find(({ id }) => id === addTo?.id) ?? named[0];
  const toName = material && variantToName(material.variants);
  const variantName = value("variantName").trim();
  const duplicate = variantName
    ? material?.variants.find(({ name }) => sameName(name, variantName))
    : undefined;
  const typedUnit = value("unit");
  const unit: ItemUnit =
    material?.unit ?? (isItemUnit(typedUnit) ? typedUnit : "skein");
  const unitName = t(`unitNames.${unit}`).toLocaleLowerCase(locale);
  const defaultThreshold = category?.defaultLowStockThreshold ?? null;
  const shown = (number: number | null) =>
    number === null
      ? ""
      : editableNumber(number, locale, { max: quantityDigits });

  return (
    <div className="grid items-start gap-space-6 lg:grid-cols-[3fr_2fr]">
      <AddPreview
        value={value}
        fieldValues={sentFieldValues(typed)}
        category={category}
        material={material}
        unit={unit}
        className="lg:sticky lg:top-space-6 lg:order-last"
      />
      <form
        key={sent.key}
        ref={formRef}
        action={action}
        onChange={onChange}
        // The day where the maker is, not where the server is.
        onSubmit={() => (dateRef.current!.value = today())}
        className="flex min-w-0 flex-col gap-space-5"
      >
        <StartingWith values={typed}>
          {(start) => (
            <>
              <input type="hidden" name="date" ref={dateRef} />
              <input type="hidden" name="itemId" value={material?.id ?? ""} />
              <Panel title={t("adding.what")} className="gap-space-5">
                <RadioChips
                  label={t("category")}
                  name="categoryId"
                  defaultValue={start("categoryId")}
                  options={categories.map(({ id, name }) => ({
                    value: id,
                    label: name,
                  }))}
                  error={errors.categoryId}
                />
                <LabeledInput
                  label={t("adding.materialName")}
                  name="name"
                  placeholder={t("item.namePlaceholder")}
                  defaultValue={start("name")}
                  hint={material && t("adding.known")}
                  error={errors.name}
                  list={known.length ? datalistId : undefined}
                  autoComplete="off"
                  aria-required
                />
                <datalist id={datalistId}>
                  {[...new Set(known.map(({ name }) => name))].map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <div className="flex flex-col gap-space-3">
                  <LabeledInput
                    label={t("variants.name")}
                    name="variantName"
                    placeholder={t("variants.namePlaceholder")}
                    defaultValue={start("variantName")}
                    hint={material ? undefined : t("adding.variantNameHint")}
                    error={errors.variantName}
                    aria-required={material ? true : undefined}
                  />
                  {material && duplicate && (
                    <Notice tone="low">
                      {t.rich("adding.duplicate", {
                        material: material.name,
                        variant: duplicate.name,
                        link: (chunks) => (
                          <Link
                            href={`/inventory/variants/${duplicate.id}`}
                            className={linkStyle}
                          >
                            {chunks}
                          </Link>
                        ),
                      })}
                    </Notice>
                  )}
                </div>
                {toName && (
                  <StartingWith key={toName.id} values={typed}>
                    {(start) => (
                      <LabeledInput
                        label={t("adding.existingName")}
                        name="existingVariantName"
                        defaultValue={start("existingVariantName")}
                        hint={t("adding.existingNameHint", {
                          material: material.name,
                        })}
                        error={errors.existingVariantName}
                        aria-required
                      />
                    )}
                  </StartingWith>
                )}
                <ColorPicker
                  defaultValue={start("color")}
                  error={errors.color}
                />
                {category && (
                  <StartingWith key={category.id} values={typed}>
                    {(_, values) => (
                      <FieldInputs
                        fields={category.fields}
                        values={sentFieldValues(values)}
                        suggestions={suggestions}
                        errors={errors}
                      />
                    )}
                  </StartingWith>
                )}
                {material ? (
                  <div className="flex flex-col gap-space-4">
                    <UnitSelect key="known" value={unit} disabled />
                    {unit === "skein" && (
                      <SkeinSizeInputs
                        key={material.id}
                        grams={shown(material.gramsPerSkein)}
                        meters={shown(material.metersPerSkein)}
                        disabled
                      />
                    )}
                    <p className="text-caption text-ink-muted">
                      {t("adding.measureHint", { material: material.name })}
                    </p>
                  </div>
                ) : (
                  <StartingWith key="new" values={typed}>
                    {(start) => (
                      <>
                        <UnitSelect
                          name="unit"
                          defaultValue={start("unit") || "skein"}
                        />
                        {unit === "skein" && (
                          <StartingWith values={typed}>
                            {(start) => (
                              <SkeinSizeInputs
                                grams={start("gramsPerSkein")}
                                meters={start("metersPerSkein")}
                                errors={errors}
                              />
                            )}
                          </StartingWith>
                        )}
                      </>
                    )}
                  </StartingWith>
                )}
              </Panel>
              <Panel title={t("adding.howMuch")} className="gap-space-5">
                <LabeledInput
                  label={t("stock.quantity", { unit: unitName })}
                  name="quantity"
                  number={{ marker: t(`unitMarkers.${unit}`) }}
                  defaultValue={start("quantity")}
                  hint={t("adding.quantityHint")}
                  error={errors.quantity}
                />
                <LabeledInput
                  label={t("stock.totalPrice", { currency })}
                  name="totalPrice"
                  number={moneyHints(currency)}
                  defaultValue={start("totalPrice")}
                  hint={t("stock.totalPriceHint")}
                  error={errors.totalPrice}
                />
                <LabeledInput
                  label={t("threshold.label")}
                  name="lowStockThreshold"
                  number={{ marker: t(`unitMarkers.${unit}`) }}
                  defaultValue={start("lowStockThreshold")}
                  // The default it falls back to when left blank, if any.
                  {...(defaultThreshold !== null && {
                    placeholder: shown(defaultThreshold),
                  })}
                  hint={
                    !category
                      ? undefined
                      : defaultThreshold === null
                        ? t("threshold.hintNoDefault")
                        : t("threshold.hintInherited", {
                            quantity: t(`units.${unit}`, {
                              count: defaultThreshold,
                            }),
                          })
                  }
                  error={errors.lowStockThreshold}
                />
                <div className="flex flex-col gap-space-2">
                  <Label htmlFor={notesId}>{t("variants.notes")}</Label>
                  <Textarea
                    id={notesId}
                    name="notes"
                    rows={4}
                    defaultValue={start("notes")}
                    placeholder={t("variants.notesPlaceholder")}
                  />
                </div>
              </Panel>
            </>
          )}
        </StartingWith>
        <InventoryFormError code={state.error} />
        <div className="flex flex-wrap gap-space-3">
          <Button type="submit" disabled={pending}>
            {pending ? t("adding.adding") : t("add")}
          </Button>
          <Link
            href="/inventory"
            className={buttonVariants({ variant: "outline" })}
          >
            {t("stock.cancel")}
          </Link>
        </div>
      </form>
    </div>
  );
}

/**
 * Everything typed in a form so far, by input name, for what else shows to
 * follow. An input that has left the form, such as a field of the category
 * chosen before, keeps what was typed in it. The form is read after every
 * change (`onChange`) and as it first shows: something may have been typed
 * before the page was interactive.
 */
function useTyped(
  formRef: React.RefObject<HTMLFormElement | null>,
  initial: () => SentValues,
) {
  const [typed, setTyped] = useState(initial);
  const [change, onChange] = useReducer((count: number) => count + 1, 0);
  // After rendering, not in the event: the colour picker's hidden input has
  // the new colour only then.
  useEffect(() => {
    const now = sentValues(new FormData(formRef.current!));
    setTyped((before) => ({ ...before, ...now }));
  }, [formRef, change]);
  return { typed, onChange };
}

/**
 * Inputs that start with the `values` typed when they first show. A default
 * value must not change while its input is there.
 */
function StartingWith({
  values,
  children,
}: {
  values: SentValues;
  children: (
    /** The value an input starts with, by name; "" for none. */
    start: (name: string) => string,
    values: SentValues,
  ) => ReactNode;
}) {
  const [initial] = useState(values);
  return children((name) => initial[name]?.[0] ?? "", initial);
}
