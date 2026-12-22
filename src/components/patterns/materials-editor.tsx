"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { startTransition, useId, useState } from "react";

import {
  addMaterialSlotAction,
  arrangeMaterialSlotsAction,
  updateMaterialSlotAction,
  type FormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { RefusalMessage, LabeledInput } from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { ListMotion } from "@/components/ui/list-motion";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  addBoxStyle,
  inputGridStyle,
  linkStyle,
  listStyle,
} from "@/components/ui/styles";
import { editableNumber } from "@/lib/money";
import { isItemUnit, itemUnits, quantityDigits } from "@/lib/units";
import { cn } from "@/lib/utils";
import type { MaterialChoice, MaterialSlot } from "@/server/patterns/materials";

import { SlotText } from "./materials-list";
import { ArrangeButton } from "./arrange-button";
import { IconButton } from "./icon-button";
import { PatternFormError } from "./pattern-form-error";

const initialState: FormState = { error: null };

type Arrange = (form: FormData) => void;

/**
 * Edits a pattern's material slots on the spot, each saved as it changes.
 * Slots pick their kind of supply, and optionally an item and variant, from
 * `choices`, the inventory in use.
 */
export function MaterialsEditor({
  patternId,
  slots,
  choices,
}: {
  patternId: string;
  slots: MaterialSlot[];
  choices: MaterialChoice[];
}) {
  const t = useTranslations("Patterns.materials");
  // Moves and deletions share one action: one runs at a time.
  const [state, arrange, arranging] = useSaveAction(
    arrangeMaterialSlotsAction,
    initialState,
    "save-failed",
  );
  const [editing, setEditing] = useState<string>();
  const addId = useId();

  return (
    <div className="flex flex-col gap-space-6">
      <PatternFormError code={state.error} />
      <ListMotion>
        {slots.length === 0 ? (
          <EmptyStateInline>{t("noSlots")}</EmptyStateInline>
        ) : (
          <ol className={listStyle}>
            {slots.map((slot, index) => (
              // The same item while it's edited: editing isn't adding.
              <li
                key={slot.id}
                data-list-item
                className={cn(
                  "px-space-4",
                  editing === slot.id
                    ? "py-space-4"
                    : "flex flex-wrap items-center justify-between gap-x-space-2 py-space-2",
                )}
              >
                {editing === slot.id ? (
                  <SlotForm
                    target={{ slot }}
                    choices={choices}
                    onDone={() => setEditing(undefined)}
                    onCancel={() => setEditing(undefined)}
                  />
                ) : (
                  <SlotItem
                    slot={slot}
                    place={index + 1}
                    last={index === slots.length - 1}
                    onEdit={() => setEditing(slot.id)}
                    arrange={arrange}
                    arranging={arranging}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </ListMotion>
      <section
        aria-labelledby={addId}
        className={cn(addBoxStyle, "flex flex-col gap-space-3")}
      >
        <h2 id={addId} className="text-title-sm">
          {t("add")}
        </h2>
        {choices.length ? (
          <SlotForm
            target={{ patternId }}
            choices={choices}
            variant={editing ? "outline" : "default"}
          />
        ) : (
          <p>
            <Link href="/inventory/categories/new" className={linkStyle}>
              {t("noCategories")}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}

/** A slot in its list item, with its actions. */
function SlotItem({
  slot,
  place,
  last,
  onEdit,
  arrange,
  arranging,
}: {
  slot: MaterialSlot;
  /** Among the pattern's slots, from 1. */
  place: number;
  last: boolean;
  onEdit: () => void;
  arrange: Arrange;
  arranging: boolean;
}) {
  const t = useTranslations("Patterns.materials");
  return (
    <>
      <div className="min-w-0 flex-1 basis-60">
        <SlotText slot={slot} />
      </div>
      <div
        role="group"
        aria-label={t("slotActions", { label: slot.label })}
        className="flex"
      >
        <IconButton icon={Pencil} label={t("editSlot")} onClick={onEdit} />
        <ArrangeButton
          arrange={arrange}
          fields={{ id: slot.id }}
          intent="move"
          to={place - 1}
          icon={ArrowUp}
          label={t("moveUp")}
          disabled={arranging || place === 1}
        />
        <ArrangeButton
          arrange={arrange}
          fields={{ id: slot.id }}
          intent="move"
          to={place + 1}
          icon={ArrowDown}
          label={t("moveDown")}
          disabled={arranging || last}
        />
        <ArrangeButton
          arrange={arrange}
          fields={{ id: slot.id }}
          intent="delete"
          icon={Trash2}
          label={t("delete")}
          disabled={arranging}
        />
      </div>
    </>
  );
}

/**
 * `choices` with what `slot` refers to added where it's missing, i.e.
 * archived, so editing it keeps its category and suggestion on offer.
 */
function withSlotRefs(
  choices: MaterialChoice[],
  slot: MaterialSlot | undefined,
): MaterialChoice[] {
  if (!slot) return choices;
  const { category, suggestedItem: item, suggestedVariant: variant } = slot;
  const withItem = (items: MaterialChoice["items"]) => {
    if (!item) return items;
    const found = items.find((choice) => choice.id === item.id) ?? {
      id: item.id,
      name: item.name,
      unit: slot.unit,
      variants: [],
    };
    const variants =
      variant && !found.variants.some((choice) => choice.id === variant.id)
        ? [...found.variants, { id: variant.id, name: variant.name }]
        : found.variants;
    return upsert(items, { ...found, variants });
  };
  const found = choices.find((choice) => choice.id === category.id) ?? {
    id: category.id,
    name: category.name,
    items: [],
  };
  return upsert(choices, { ...found, items: withItem(found.items) });
}

/** `list` with `entry` in place of the one with its id, or added last. */
function upsert<T extends { id: string }>(list: T[], entry: T): T[] {
  return list.some((other) => other.id === entry.id)
    ? list.map((other) => (other.id === entry.id ? entry : other))
    : [...list, entry];
}

/**
 * Adds a slot to the pattern (`patternId`), or edits one (`slot`). Kept
 * controlled: the item and variant on offer follow the chosen category and
 * item, and what was chosen and typed stays when the save is refused (the
 * form then renders afresh on it: see `useSentValues`).
 */
function SlotForm({
  target,
  choices: inUse,
  variant = "default",
  onDone,
  onCancel,
}: {
  target: { patternId: string } | { slot: MaterialSlot };
  choices: MaterialChoice[];
  /** Of its submit button. */
  variant?: "default" | "outline";
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("Patterns.materials");
  const tUnits = useTranslations("Inventory.unitNames");
  const tUnitMarkers = useTranslations("Inventory.unitMarkers");
  const tError = useTranslations("Patterns.errors");
  const locale = useLocale();
  const adding = "patternId" in target;
  const blank = {
    label: "",
    categoryId: "",
    description: "",
    quantity: "",
    unit: "",
    suggestedItemId: "",
    suggestedVariantId: "",
  };
  const [draft, setDraft] = useState(() =>
    adding
      ? blank
      : {
          label: target.slot.label,
          categoryId: target.slot.category.id,
          description: target.slot.description,
          quantity: editableNumber(target.slot.quantity, locale, {
            max: quantityDigits,
          }),
          unit: target.slot.unit,
          suggestedItemId: target.slot.suggestedItem?.id ?? "",
          suggestedVariantId: target.slot.suggestedVariant?.id ?? "",
        },
  );
  const choices = withSlotRefs(inUse, adding ? undefined : target.slot);
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await (
        adding ? addMaterialSlotAction : updateMaterialSlotAction
      )(previous, form);
      if (!next.error && !next.fieldErrors) {
        // Blank only once the action is done, as one transition with it: React
        // then resets the form, and would blank the selects of the next slot
        // if it was already being filled in.
        if (adding) startTransition(() => setDraft(blank));
        onDone?.();
      }
      return next;
    },
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = inputMessages(state.fieldErrors, tError);
  const categoryId = useId();
  const unitId = useId();
  const itemId = useId();
  const variantId = useId();
  const category = choices.find((choice) => choice.id === draft.categoryId);
  const item = category?.items.find(
    (choice) => choice.id === draft.suggestedItemId,
  );

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-4"
    >
      {adding ? (
        <input type="hidden" name="patternId" value={target.patternId} />
      ) : (
        <input type="hidden" name="id" value={target.slot.id} />
      )}
      <div className={inputGridStyle}>
        <LabeledInput
          label={t("label")}
          name="label"
          placeholder={t("labelPlaceholder")}
          value={draft.label}
          onChange={(event) =>
            setDraft({ ...draft, label: event.target.value })
          }
          error={errors.label}
          required
          autoFocus={!adding}
        />
        <div className="flex flex-col gap-space-2">
          <Label htmlFor={categoryId}>{t("category")}</Label>
          <NativeSelect
            id={categoryId}
            name="categoryId"
            required
            aria-invalid={errors.categoryId ? true : undefined}
            aria-describedby={
              errors.categoryId ? `${categoryId}-error` : undefined
            }
            value={draft.categoryId}
            onChange={(event) =>
              setDraft({
                ...draft,
                categoryId: event.target.value,
                suggestedItemId: "",
                suggestedVariantId: "",
              })
            }
            className="w-full"
          >
            <NativeSelectOption value="">{t("choose")}</NativeSelectOption>
            {choices.map((choice) => (
              <NativeSelectOption key={choice.id} value={choice.id}>
                {choice.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <RefusalMessage
            id={`${categoryId}-error`}
            error={errors.categoryId}
          />
        </div>
      </div>
      <LabeledInput
        label={t("description")}
        name="description"
        placeholder={t("descriptionPlaceholder")}
        value={draft.description}
        onChange={(event) =>
          setDraft({ ...draft, description: event.target.value })
        }
      />
      <div className="grid grid-cols-2 gap-space-4">
        <LabeledInput
          label={t("quantity")}
          hint={t("quantityHint")}
          name="quantity"
          // In the unit chosen beside it, once one is.
          number={{
            marker: isItemUnit(draft.unit)
              ? tUnitMarkers(draft.unit)
              : undefined,
          }}
          error={errors.quantity}
          required
          value={draft.quantity}
          onChange={(event) =>
            setDraft({ ...draft, quantity: event.target.value })
          }
        />
        <div className="flex flex-col gap-space-2">
          <Label htmlFor={unitId}>{t("unit")}</Label>
          <NativeSelect
            id={unitId}
            name="unit"
            required
            value={draft.unit}
            onChange={(event) =>
              setDraft({ ...draft, unit: event.target.value })
            }
            className="w-full"
          >
            <NativeSelectOption value="">{t("choose")}</NativeSelectOption>
            {itemUnits.map((unit) => (
              <NativeSelectOption key={unit} value={unit}>
                {tUnits(unit)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      {category && category.items.length > 0 && (
        <div className={inputGridStyle}>
          <div className="flex flex-col gap-space-2">
            <Label htmlFor={itemId}>{t("suggestedItem")}</Label>
            <NativeSelect
              id={itemId}
              name="suggestedItemId"
              value={draft.suggestedItemId}
              aria-describedby={`${itemId}-hint`}
              onChange={(event) => {
                const picked = category.items.find(
                  (choice) => choice.id === event.target.value,
                );
                setDraft({
                  ...draft,
                  suggestedItemId: event.target.value,
                  suggestedVariantId: "",
                  // Counted like the item, unless a unit was already chosen.
                  unit: draft.unit || picked?.unit || "",
                });
              }}
              className="w-full"
            >
              <NativeSelectOption value="">
                {t("noSuggestion")}
              </NativeSelectOption>
              {category.items.map((choice) => (
                <NativeSelectOption key={choice.id} value={choice.id}>
                  {choice.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <p id={`${itemId}-hint`} className="text-caption text-ink-muted">
              {t("suggestionHint")}
            </p>
          </div>
          {item && item.variants.length > 0 && (
            <div className="flex flex-col gap-space-2">
              <Label htmlFor={variantId}>{t("suggestedVariant")}</Label>
              <NativeSelect
                id={variantId}
                name="suggestedVariantId"
                value={draft.suggestedVariantId}
                onChange={(event) =>
                  setDraft({ ...draft, suggestedVariantId: event.target.value })
                }
                className="w-full"
              >
                <NativeSelectOption value="">
                  {t("noSuggestion")}
                </NativeSelectOption>
                {item.variants.map((choice) => (
                  <NativeSelectOption key={choice.id} value={choice.id}>
                    {choice.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
        </div>
      )}
      <PatternFormError code={state.error} />
      <div className="flex flex-wrap gap-space-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {pending
            ? adding
              ? t("adding")
              : t("saving")
            : adding
              ? t("add")
              : t("save")}
        </Button>
        {onCancel && (
          <Button type="button" variant="text" onClick={onCancel}>
            {t("cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
