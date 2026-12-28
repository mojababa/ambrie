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
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { RadioChips } from "@/components/forms/radio-chips";
import { Panel } from "@/components/ui/panel";
import { inputGridStyle, linkStyle } from "@/components/ui/styles";
import { Textarea } from "@/components/ui/textarea";
import type { Currency } from "@/lib/currencies";
import { today } from "@/lib/dates";
import { sameName, variantToName, type ItemMeasure } from "@/lib/materials";
import { editableNumber } from "@/lib/money";
import { sentValues, type SentValues } from "@/lib/sent-values";
import { parseDecimal } from "@/lib/typed-numbers";
import { isItemUnit, quantityDigits } from "@/lib/units";
import type { ItemToAddTo } from "@/server/inventory/adding";
import type { Category } from "@/server/inventory/categories";

import { AddPreview } from "./add-preview";
import { ColorPicker } from "./color-picker";
import { FieldInputs, sentFieldValues } from "./field-inputs";
import { InventoryFormError, useInputMessages } from "./form-status";
import { useThresholdDefault } from "./low-stock-threshold";
import { AmountInputs, SkeinSizeInputs, UnitSelect } from "./measure-inputs";
import { PhotoField, withPhoto, type PhotoChoice } from "./photo-field";

const initialState: FormState = { error: null };

/**
 * Adds to the inventory: a material, with its first variant, or, once its
 * name is one the maker has in the category, another variant of that one. A
 * preview shows the card it will get.
 */
export function AddForm({
  categories,
  items,
  suggestions,
  currency,
  addTo,
}: {
  /** The active ones: at least one. */
  categories: Category[];
  /** The active items in them. */
  items: ItemToAddTo[];
  /** Field values already in use, by field id. */
  suggestions: Record<string, string[]>;
  currency: Currency;
  /** The item it was opened to add a variant to, if any. */
  addTo?: ItemToAddTo;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  // Here, not in its field: a refused form renders afresh.
  const [photo, setPhoto] = useState<PhotoChoice>();
  const [state, action, pending] = useSaveAction(
    withPhoto(addToInventoryAction, photo),
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = useInputMessages(state);
  const dateRef = useRef<HTMLInputElement>(null);
  const datalistId = useId();
  const notesId = useId();

  const { typed, onChange } = useTyped(formRef, () => {
    if (sent.values) return sent.values;
    return addTo ? { categoryId: [addTo.categoryId], name: [addTo.name] } : {};
  });
  const value = (name: string) => typed[name]?.[0] ?? "";

  const category = categories.find(({ id }) => id === value("categoryId"));
  const known = items.filter((each) => each.categoryId === category?.id);
  const named = known.filter(({ name }) => sameName(name, value("name")));
  // Of several with the name, the one asked for, or else the oldest.
  const item = named.find(({ id }) => id === addTo?.id) ?? named[0];
  const toName = item && variantToName(item.variants);
  const variantName = value("variantName").trim();
  const duplicate = variantName
    ? item?.variants.find(({ name }) => sameName(name, variantName))
    : undefined;
  const sameNames =
    toName &&
    variantName &&
    sameName(value("existingVariantName"), variantName);
  const typedUnit = value("unit");
  const size = (name: string) => {
    const typedSize = parseDecimal(value(name)) ?? 0;
    return typedSize > 0 ? typedSize : null;
  };
  const newUnit = isItemUnit(typedUnit) ? typedUnit : "skein";
  const measure: ItemMeasure = item ?? {
    unit: newUnit,
    // What was typed stays when another unit is chosen.
    gramsPerSkein: newUnit === "skein" ? size("gramsPerSkein") : null,
    metersPerSkein: newUnit === "skein" ? size("metersPerSkein") : null,
  };
  const { unit } = measure;
  const threshold = useThresholdDefault(
    category?.defaultLowStockThreshold ?? null,
    measure,
  );
  const shown = (number: number | null) =>
    number === null
      ? ""
      : editableNumber(number, locale, { max: quantityDigits });

  return (
    <div className="grid items-start gap-space-6 lg:grid-cols-[3fr_2fr] lg:gap-x-space-8">
      <AddPreview
        value={value}
        fieldValues={sentFieldValues(typed)}
        category={category}
        item={item}
        measure={measure}
        photo={photo ?? undefined}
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
              <input type="hidden" name="itemId" value={item?.id ?? ""} />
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
                <div className={inputGridStyle}>
                  <LabeledInput
                    label={t("adding.materialName")}
                    name="name"
                    placeholder={t("item.namePlaceholder")}
                    defaultValue={start("name")}
                    hint={item && t("adding.known")}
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
                      hint={item ? undefined : t("adding.variantNameHint")}
                      error={errors.variantName}
                      aria-required={item ? true : undefined}
                    />
                    {item && duplicate && (
                      <Notice tone="low">
                        {t.rich("adding.duplicate", {
                          material: item.name,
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
                </div>
                {toName && (
                  <div key={toName.id} className="flex flex-col gap-space-3">
                    <StartingWith values={typed}>
                      {(nameStart) => (
                        <LabeledInput
                          label={t("adding.existingName")}
                          name="existingVariantName"
                          defaultValue={nameStart("existingVariantName")}
                          hint={t("adding.existingNameHint", {
                            material: item.name,
                          })}
                          error={errors.existingVariantName}
                          aria-required
                        />
                      )}
                    </StartingWith>
                    {sameNames && (
                      <Notice tone="low">{t("adding.sameNames")}</Notice>
                    )}
                  </div>
                )}
                <ColorPicker
                  defaultValue={start("color")}
                  error={errors.color}
                />
                <PhotoField
                  choice={photo}
                  onChoose={setPhoto}
                  error={errors.photo}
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
                {item ? (
                  <div className="flex flex-col gap-space-4">
                    <UnitSelect key="known" value={unit} disabled />
                    {unit === "skein" && (
                      <SkeinSizeInputs
                        key={item.id}
                        grams={shown(item.gramsPerSkein)}
                        meters={shown(item.metersPerSkein)}
                        disabled
                      />
                    )}
                    <p className="text-caption text-ink-muted">
                      {t("adding.measureHint", { material: item.name })}
                    </p>
                  </div>
                ) : (
                  <StartingWith key="new" values={typed}>
                    {(unitStart) => (
                      <>
                        <UnitSelect
                          name="unit"
                          defaultValue={unitStart("unit") || "skein"}
                        />
                        {unit === "skein" && (
                          <StartingWith values={typed}>
                            {(sizeStart) => (
                              <SkeinSizeInputs
                                grams={sizeStart("gramsPerSkein")}
                                meters={sizeStart("metersPerSkein")}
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
                <div className={inputGridStyle}>
                  <AmountInputs
                    // Its two inputs join the others' grid.
                    className="contents"
                    label={(unitName) =>
                      t("stock.quantity", { unit: unitName })
                    }
                    name="quantity"
                    measure={measure}
                    start={start("quantity")}
                    startGrams={value("quantityGrams")}
                    hint={t("adding.quantityHint")}
                    errors={errors}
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
                    {...(threshold.placeholder && {
                      placeholder: threshold.placeholder,
                    })}
                    hint={category && threshold.hint}
                    error={errors.lowStockThreshold}
                  />
                </div>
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
