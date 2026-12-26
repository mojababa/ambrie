"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  restockAction,
  type FormState,
} from "@/app/[locale]/(app)/inventory/actions";
import { useToday } from "@/components/app/use-now";
import { useSentValues } from "@/components/app/use-sent-values";
import { LabeledInput } from "@/components/forms/inputs";
import { useFocusOnRefusedInput } from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { cardStyle, eyebrowStyle } from "@/components/ui/styles";
import type { Currency } from "@/lib/currencies";
import { matchesSearch, sumUp } from "@/lib/restock";
import { sentValues, type SentValues } from "@/lib/sent-values";
import { cn } from "@/lib/utils";
import type { BrowsedVariant } from "@/server/inventory/browse";
import type { Category } from "@/server/inventory/categories";

import { InventoryFormError, useInputMessages } from "./form-status";
import { priceName, quantityName, RestockRow } from "./restock-row";

const initialState: FormState = { error: null };

type RestockFormProps = {
  /** The active variants, by category: at least one. */
  groups: (Pick<Category, "id" | "name" | "fields"> & {
    variants: BrowsedVariant[];
  })[];
  currency: Currency;
  /** Whether it first lists only what's running low. */
  startLow: boolean;
};

/**
 * Counts in what was bought of any number of variants, saved together. Once
 * saved or cancelled it starts afresh: Next.js keeps a page that was left,
 * with everything typed in it, for coming back to.
 */
export function RestockForm(props: RestockFormProps) {
  const [visit, setVisit] = useState(0);
  return (
    <Restock
      key={visit}
      onDone={() => setVisit((before) => before + 1)}
      {...props}
    />
  );
}

function Restock({
  groups,
  currency,
  startLow,
  onDone,
}: RestockFormProps & {
  /** Called as the page is left, once its amounts are saved or given up. */
  onDone: () => void;
}) {
  const t = useTranslations("Inventory");
  const locale = useLocale();
  const [state, action, pending] = useSaveAction(
    restockAction,
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = useInputMessages(state);
  const today = useToday();
  const listId = useId();

  // Everything typed, by input name, whether its row shows or not.
  const [typed, setTyped] = useState<SentValues>(() => sent.values ?? {});
  const value = (name: string) => typed[name]?.[0] ?? "";
  const enter = useCallback(
    (name: string, text: string) =>
      setTyped((before) => ({ ...before, [name]: [text] })),
    [],
  );
  // What was typed before the page could follow it.
  const takeEarlyTyping = useEffectEvent(() => {
    const early = Object.entries(
      sentValues(new FormData(formRef.current!)),
    ).filter(([name, [text]]) => name !== "date" && text && !typed[name]);
    if (early.length) {
      setTyped((before) => ({ ...before, ...Object.fromEntries(early) }));
    }
  });
  useEffect(() => takeEarlyTyping(), []);

  const [search, setSearch] = useState("");
  const [onlyLow, setOnlyLow] = useState(startLow);

  // Set once it's sent or cancelled, until it's refused. Left before the
  // answer comes, it's most likely saved: amounts kept could be saved twice.
  const done = useRef(false);
  useEffect(() => {
    done.current = false;
  }, [state]);
  const leave = useEffectEvent(() => {
    setSearch("");
    setOnlyLow(startLow);
    if (!done.current) return;
    done.current = false;
    onDone();
  });
  useLayoutEffect(() => () => leave(), []);

  const variants = groups.flatMap((group) => group.variants);
  const shown = new Set(
    groups.flatMap(({ fields, variants }) =>
      variants
        .filter(
          (variant) =>
            // A row to fix is never out of sight.
            errors[quantityName(variant.id)] ||
            errors[priceName(variant.id)] ||
            ((!onlyLow || variant.lowStock) &&
              matchesSearch(variant, fields, search)),
        )
        .map(({ id }) => id),
    ),
  );
  const { skeins, others } = sumUp(
    variants.map(({ id, item }) => ({
      itemId: item.id,
      unit: item.unit,
      quantity: value(quantityName(id)),
    })),
    locale,
  );

  return (
    <div className="flex flex-col gap-space-5 max-md:flex-1">
      <div className="flex flex-col gap-space-3">
        <form
          role="search"
          className="max-w-120"
          onSubmit={(event) => event.preventDefault()}
        >
          <SearchField
            label={t("search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-controls={listId}
          />
        </form>
        <div className="flex flex-wrap items-center justify-between gap-x-space-4">
          <p role="status" className="text-small text-ink-muted">
            {t("variantCount", { count: shown.size })}
          </p>
          {(onlyLow || variants.some(({ lowStock }) => lowStock)) && (
            <Button variant="text" onClick={() => setOnlyLow(!onlyLow)}>
              {onlyLow ? t("restock.showAll") : t("restock.onlyLow")}
            </Button>
          )}
        </div>
      </div>
      <form
        key={sent.key}
        ref={formRef}
        action={action}
        onSubmit={() => (done.current = true)}
        className="flex flex-col gap-space-6 max-md:flex-1"
      >
        <LabeledInput
          label={t("restock.date")}
          name="date"
          type="date"
          required
          // Today, until another day is chosen.
          value={typed.date?.[0] ?? today ?? ""}
          onChange={(event) => enter("date", event.target.value)}
          error={errors.date}
          className="max-w-60"
        />
        <div id={listId} className="flex flex-col gap-space-6">
          {groups.map(({ id, name, fields, variants }) => (
            // Rows out of sight stay in the form, to be sent with the rest.
            <section
              key={id}
              aria-labelledby={`${listId}-${id}`}
              hidden={!variants.some((variant) => shown.has(variant.id))}
              className="flex flex-col gap-space-2"
            >
              <h2 id={`${listId}-${id}`} className={eyebrowStyle}>
                {name}
              </h2>
              <ul
                className={cn(
                  cardStyle,
                  // Two columns once each has room for a row side by side
                  // (`@2xl` in `RestockRow`).
                  "grid grid-cols-[repeat(auto-fill,minmax(min(100%,680px),1fr))] overflow-hidden",
                )}
              >
                {variants.map((variant) => (
                  <RestockRow
                    key={variant.id}
                    variant={variant}
                    fields={fields}
                    currency={currency}
                    quantity={value(quantityName(variant.id))}
                    price={value(priceName(variant.id))}
                    onEnter={enter}
                    quantityError={errors[quantityName(variant.id)]}
                    priceError={errors[priceName(variant.id)]}
                    hidden={!shown.has(variant.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
          {shown.size === 0 && (
            <EmptyStateInline>
              {t(search.trim() ? "restock.noMatch" : "restock.noneLow")}
            </EmptyStateInline>
          )}
        </div>
        {/* In reach however long the list is: on a phone above the tab bar
            (`min-h-14` and padding), also when the list is short. */}
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 mt-auto flex flex-col gap-space-2 md:bottom-space-6">
          <InventoryFormError code={state.error} />
          <div
            data-slot="ink-bar"
            className="flex flex-wrap items-center gap-x-space-4 gap-y-space-2 rounded-card-lg bg-ink px-space-5 py-space-3 text-ink-inverse shadow-toast sm:rounded-pill"
          >
            <p role="status" className="min-w-0 flex-[1_1_200px] font-medium">
              {!skeins && !others
                ? t("restock.summary.none")
                : !others
                  ? t("restock.summary.skeins", { skeins })
                  : !skeins
                    ? t("restock.summary.others", { others })
                    : t("restock.summary.both", { skeins, others })}
            </p>
            <div className="flex gap-space-4">
              <Button type="submit" disabled={pending}>
                {pending ? t("stock.saving") : t("stock.save")}
              </Button>
              <Link
                href="/inventory"
                onNavigate={() => (done.current = true)}
                className={cn(
                  buttonVariants({ variant: "text" }),
                  "text-ink-inverse hover:text-ink-inverse hover:underline",
                )}
              >
                {t("stock.cancel")}
              </Link>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
