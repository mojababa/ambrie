"use client";

import { useTranslations } from "next-intl";
import { startTransition, useId, useState } from "react";

import {
  deleteTransactionAction,
  recordStockAction,
  updateTransactionAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import {
  CheckedInput,
  moneyHints,
  NumberInput,
} from "@/components/forms/inputs";
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Currency } from "@/lib/currencies";
import { today } from "@/lib/dates";
import type { ItemUnit } from "@/lib/units";
import type { StockType } from "@/lib/transaction-types";

import { InventoryFormError, useInputMessages } from "./form-status";
import { AmountInputs } from "./measure-inputs";
import { useFormatAmount } from "./use-format-amount";

const initialState: FormState = { error: null };

/** What the dialog records or edits. */
export type StockDialogTarget =
  | {
      record: StockType;
      variantId: string;
      onHand: number;
      gramsPerSkein: number | null;
    }
  | { edit: EditableTransaction };

/**
 * How an adjustment changes the count: to what was counted (only when
 * recording one), or by an amount added or removed.
 */
type Direction = "count" | "add" | "remove";

/** The words that differ between restocking and correcting a count. */
const copy = {
  purchase: {
    title: "stock.restock",
    intro: "stock.restockIntro",
    quantity: "stock.quantity",
    notePlaceholder: "stock.notePlaceholder",
  },
  adjustment: {
    title: "stock.adjust",
    intro: "stock.adjustIntro",
    quantity: "stock.change",
    notePlaceholder: "stock.notePlaceholderAdjustment",
  },
} as const;

/** A recorded transaction as the edit form starts from it. */
export type EditableTransaction = {
  id: string;
  type: StockType;
  /** Without a sign, as typed in the locale; `removed` says which way. */
  quantity: string;
  removed: boolean;
  /** For a purchase with a price, as typed in the locale. */
  totalPrice: string | null;
  date: string;
  note: string;
};

/**
 * A button opening a form that records a purchase or an adjustment of a
 * variant (`record`), or edits or deletes a recorded one (`edit`). It
 * closes once saved.
 */
export function StockDialog({
  target,
  unit,
  currency,
  label,
  variant = "outline",
}: {
  target: StockDialogTarget;
  unit: ItemUnit;
  currency: Currency;
  label: string;
  variant?: "default" | "outline" | "text";
}) {
  const t = useTranslations("Inventory");
  const type = "record" in target ? target.record : target.edit.type;

  return (
    <FormDialog
      trigger={<Button variant={variant} />}
      label={label}
      title={
        "edit" in target
          ? t("stock.editTitle", { type: t(`stock.typeNames.${type}`) })
          : t(copy[type].title)
      }
      description={
        "edit" in target ? t("stock.editIntro") : t(copy[type].intro)
      }
    >
      {(close) => (
        <StockForm
          target={target}
          type={type}
          unit={unit}
          currency={currency}
          onDone={close}
        />
      )}
    </FormDialog>
  );
}

function StockForm({
  target,
  type,
  unit,
  currency,
  onDone,
}: {
  target: StockDialogTarget;
  type: StockType;
  unit: ItemUnit;
  currency: Currency;
  onDone: () => void;
}) {
  const t = useTranslations("Inventory");
  const formatAmount = useFormatAmount();
  const editing = "edit" in target ? target.edit : undefined;
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await (
        editing ? updateTransactionAction : recordStockAction
      )(previous, form);
      if (next.saved) onDone();
      return next;
    },
    initialState,
    "save-failed",
  );
  const formRef = useFocusOnRefusedInput(state);
  const errors = useInputMessages(state);
  const ids = {
    price: useId(),
    priceHint: useId(),
    date: useId(),
    note: useId(),
  };
  // An adjustment stores the difference, so editing one changes that.
  const directions: Direction[] = editing
    ? ["add", "remove"]
    : ["count", "add", "remove"];
  const [direction, setDirection] = useState<Direction>(
    editing ? (editing.removed ? "remove" : "add") : "count",
  );
  const counting = type === "adjustment" && direction === "count";
  // A count is the new total, not a change: sent as such.
  const quantityName = counting ? "counted" : "quantity";
  const recorded = "record" in target ? target : undefined;
  // Skeins are bought whole, and an entry is edited as it was stored: in
  // grams, saving its note could round its amount.
  const inputMeasure = {
    unit,
    gramsPerSkein:
      recorded && type === "adjustment" ? recorded.gramsPerSkein : null,
  };

  return (
    <>
      <form
        ref={formRef}
        // Sent from onSubmit, not `action`: a form action resets the form,
        // which would clear what was typed when the save is refused.
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          startTransition(() => action(form));
        }}
        className="flex flex-col gap-space-4"
      >
        {editing ? (
          <input type="hidden" name="id" value={editing.id} />
        ) : (
          <>
            <input type="hidden" name="type" value={type} />
            <input
              type="hidden"
              name="variantId"
              value={"record" in target ? target.variantId : ""}
            />
          </>
        )}

        {type === "adjustment" && (
          <fieldset className="flex flex-wrap gap-x-space-4">
            {directions.map((option) => (
              <label
                key={option}
                className="flex min-h-control items-center gap-space-2"
              >
                <input
                  type="radio"
                  name="direction"
                  value={option}
                  checked={direction === option}
                  onChange={() => setDirection(option)}
                />
                {t(`stock.directions.${option}`)}
              </label>
            ))}
          </fieldset>
        )}

        <AmountInputs
          label={(unitName) =>
            counting
              ? t("stock.counted", { unit: unitName })
              : t(copy[type].quantity, { unit: unitName })
          }
          name={quantityName}
          measure={inputMeasure}
          start={editing?.quantity}
          hint={
            counting && recorded
              ? t("onHand", {
                  quantity: formatAmount(recorded.onHand, {
                    unit,
                    gramsPerSkein: recorded.gramsPerSkein,
                  }),
                })
              : undefined
          }
          required
          errors={errors}
        />

        {type === "purchase" && (
          <div className="flex flex-col gap-space-2">
            <Label htmlFor={ids.price}>
              {t("stock.totalPrice", { currency })}
            </Label>
            <NumberInput
              id={ids.price}
              name="totalPrice"
              {...moneyHints(currency)}
              defaultValue={editing?.totalPrice ?? undefined}
              error={errors.totalPrice}
              aria-describedby={ids.priceHint}
            />
            <p id={ids.priceHint} className="text-caption text-ink-muted">
              {t("stock.totalPriceHint")}
            </p>
          </div>
        )}

        <div className="flex flex-col gap-space-2">
          <Label htmlFor={ids.date}>{t("stock.date")}</Label>
          <CheckedInput
            id={ids.date}
            name="date"
            type="date"
            required
            defaultValue={editing?.date ?? today()}
            error={errors.date}
          />
        </div>

        <div className="flex flex-col gap-space-2">
          <Label htmlFor={ids.note}>{t("stock.note")}</Label>
          <Input
            id={ids.note}
            name="note"
            defaultValue={editing?.note}
            placeholder={t(copy[type].notePlaceholder)}
          />
        </div>

        <InventoryFormError code={state.error} />

        <DialogFooter>
          <Button type="submit" disabled={pending}>
            {pending ? t("stock.saving") : t("stock.save")}
          </Button>
          <DialogClose render={<Button type="button" variant="outline" />}>
            {t("stock.cancel")}
          </DialogClose>
        </DialogFooter>
      </form>
      {editing && <DeleteTransaction id={editing.id} onDeleted={onDone} />}
    </>
  );
}

/** Deletes the transaction, after asking: below its edit form. */
function DeleteTransaction({
  id,
  onDeleted,
}: {
  id: string;
  onDeleted: () => void;
}) {
  const t = useTranslations("Inventory");
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await deleteTransactionAction(previous, form);
      if (!next.error) onDeleted();
      return next;
    },
    initialState,
    "save-failed",
  );
  return (
    <form
      action={action}
      className="flex flex-col gap-space-2 border-t pt-space-4"
    >
      <input type="hidden" name="id" value={id} />
      <div>
        <Button
          type="submit"
          variant="destructive"
          disabled={pending}
          onClick={(event) => {
            if (!window.confirm(t("stock.confirmDelete"))) {
              event.preventDefault();
            }
          }}
        >
          {t("stock.delete")}
        </Button>
      </div>
      <InventoryFormError code={state.error} />
    </form>
  );
}
