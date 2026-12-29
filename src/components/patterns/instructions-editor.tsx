"use client";

import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Activity,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import {
  addPartAction,
  addRowAction,
  arrangeInstructionsAction,
  updatePartAction,
  updateRowAction,
  type FormState,
  type PartFormState,
} from "@/app/[locale]/(app)/patterns/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import {
  RefusalMessage,
  LabeledInput,
  NumberInput,
  type NumberHints,
} from "@/components/forms/inputs";
import {
  inputMessages,
  useFocusOnRefusedInput,
} from "@/components/forms/refused-inputs";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListMotion } from "@/components/ui/list-motion";
import { Panel } from "@/components/ui/panel";
import { cardStyle, dashedStyle } from "@/components/ui/styles";
import { Textarea } from "@/components/ui/textarea";
import { countMismatch } from "@/lib/notation/count-mismatch";
import { parseCrochetRow } from "@/lib/notation/crochet";
import { insertNotation, type Insertion } from "@/lib/notation/insert";
import type { Terminology } from "@/lib/notation/terminology";
import { openPart } from "@/lib/pattern-edit";
import { cn } from "@/lib/utils";
import type { PatternPart, PatternRow } from "@/server/patterns/instructions";

import { PartHeading, RowText } from "./instructions-view";
import { ArrangeButton } from "./arrange-button";
import { CountsToCheck } from "./counts-to-check";
import { IconButton } from "./icon-button";
import { PatternFormError } from "./pattern-form-error";
import { CountMismatchWarning, RowPreview } from "./row-preview";
import { StitchBar } from "./stitch-bar";
import { useEditPlace } from "./use-edit-place";

const initialState: FormState = { error: null };

/** A count of parts or stitches: a whole number. */
const countHints: NumberHints = {
  example: 3,
  exampleDigits: 0,
  inputMode: "numeric",
};

type Arrange = (form: FormData) => void;

/** The whole number typed in `input`, or null when it isn't one. */
function typedCount(input: string): number | null {
  return /^\d+$/.test(input.trim()) ? Number(input) : null;
}

/** How `row`'s stitches differ from its count, if they do. */
const rowMismatch = (row: PatternRow, terminology: Terminology) =>
  countMismatch(parseCrochetRow(row.instruction, terminology), row.stitchCount);

/**
 * Edits a pattern's written instructions on the spot: a list of its parts,
 * and the chosen one with its rows, each saved as it changes. A row's
 * actions show once it is tapped, so long parts stay readable on a phone.
 * Rows are read in the user's stitch `terminology`.
 */
export function InstructionsEditor({
  patternId,
  parts,
  terminology,
}: {
  patternId: string;
  parts: PatternPart[];
  terminology: Terminology;
}) {
  const [{ part: asked }, goTo] = useEditPlace(patternId);
  // Which part was open, and where, for when it's deleted.
  const [lastOpen, setLastOpen] = useState<{ id: string; index: number }>();
  const open = openPart(parts, asked, lastOpen);
  const openIndex = open ? parts.indexOf(open) : 0;
  if (open && (lastOpen?.id !== open.id || lastOpen.index !== openIndex)) {
    setLastOpen({ id: open.id, index: openIndex });
  }

  // Moves, copies and deletions share one action: one runs at a time.
  const [state, arrange, arranging] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      // The first part, open without being asked for, stays open as it moves.
      if (open && form.get("of") === "part" && form.get("intent") === "move") {
        goTo({ part: open.id }, { inPlace: true });
      }
      return arrangeInstructionsAction(previous, form);
    },
    initialState,
    "save-failed",
  );

  // Once the page has the part just added, it opens.
  const [added, setAdded] = useState<string>();
  const arrived = parts.some((part) => part.id === added) ? added : undefined;
  // Effects run again when a hidden section is shown: it opens once.
  const opened = useRef<string>(undefined);
  const openAdded = useEffectEvent((part: string) =>
    // The only part was already open: Back would have nothing to undo.
    goTo({ part }, { inPlace: parts.length === 1 }),
  );
  useEffect(() => {
    if (!arrived || opened.current === arrived) return;
    opened.current = arrived;
    openAdded(arrived);
  }, [arrived]);

  // A part that's gone leaves the address, for the one open in its place.
  const replacing = asked && open && open.id !== asked ? open.id : undefined;
  const replaceGone = useEffectEvent((part: string) =>
    goTo({ part }, { inPlace: true }),
  );
  useEffect(() => {
    if (replacing) replaceGone(replacing);
  }, [replacing]);

  // In one column, a part chosen from a long list may open out of sight.
  const chosen = useRef(false);
  const openPartBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!chosen.current) return;
    chosen.current = false;
    const box = openPartBox.current;
    if (box && box.getBoundingClientRect().top > window.innerHeight / 2) {
      box.scrollIntoView();
    }
  }, [open?.id]);

  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] items-start gap-space-5",
        open && "@min-[720px]:grid-cols-[240px_minmax(0,1fr)]",
      )}
    >
      <PartList
        patternId={patternId}
        parts={parts}
        openId={open?.id}
        onOpen={(part) => {
          if (part === open?.id) return;
          chosen.current = true;
          goTo({ part });
        }}
        onAdded={setAdded}
      />
      {open && (
        <div
          ref={openPartBox}
          className="flex min-w-0 scroll-mt-space-4 flex-col gap-space-3"
        >
          <PatternFormError code={state.error} />
          {/* The others are hidden, not gone: what was typed there stays. */}
          {parts.map((part, index) => (
            <Activity key={part.id} mode={part === open ? "visible" : "hidden"}>
              <PartEditor
                part={part}
                place={index + 1}
                last={index === parts.length - 1}
                arrange={arrange}
                arranging={arranging}
                terminology={terminology}
                justAdded={part.id === added}
              />
            </Activity>
          ))}
        </div>
      )}
    </div>
  );
}

/** The parts by name, the open one marked, and a way to add one. */
function PartList({
  patternId,
  parts,
  openId,
  onOpen,
  onAdded,
}: {
  patternId: string;
  parts: PatternPart[];
  openId?: string;
  onOpen: (id: string) => void;
  /** With the new part's id, as soon as it is saved. */
  onAdded: (id: string) => void;
}) {
  const t = useTranslations("Patterns.instructions");
  const [adding, setAdding] = useState(false);
  const addId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const empty = parts.length === 0;

  return (
    <Panel title={t("parts")}>
      {empty && (
        <>
          <p className="text-small text-ink-muted">{t("intro")}</p>
          <EmptyStateInline>{t("noParts")}</EmptyStateInline>
        </>
      )}
      <ListMotion>
        {!empty && (
          <ol className="-mx-space-2 flex flex-col gap-0.5">
            {parts.map((part) => (
              <li key={part.id} data-list-item>
                <button
                  type="button"
                  aria-current={part.id === openId ? "true" : undefined}
                  onClick={() => onOpen(part.id)}
                  className="flex min-h-control w-full cursor-pointer items-center gap-space-2 rounded-md px-space-2 py-space-2 text-left transition-colors duration-motion-fast ease-settle hover:bg-surface-track aria-[current=true]:bg-pink-tint aria-[current=true]:font-semibold"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {part.name}
                  </span>
                  <span className="shrink-0 text-caption font-normal text-ink-muted">
                    {t("rowCount", { count: part.rows.length })}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </ListMotion>
      {/* A pattern without parts always offers to add the first. */}
      {adding || empty ? (
        <section
          aria-labelledby={addId}
          className={cn(
            "@container flex flex-col gap-space-3",
            !empty && "border-t pt-space-4",
          )}
        >
          <h3 id={addId} className="text-title-sm">
            {t("addPart")}
          </h3>
          <PartForm
            target={{ patternId }}
            // The one primary button, until there are parts: then any number
            // of forms can be open, none of them the main one.
            variant={empty ? "default" : "outline"}
            autoFocus={adding}
            onDone={(id) => {
              setAdding(false);
              if (id) onAdded(id);
            }}
            onCancel={
              empty
                ? undefined
                : () => {
                    flushSync(() => setAdding(false));
                    addButton.current?.focus();
                  }
            }
          />
        </section>
      ) : (
        <Button
          ref={addButton}
          type="button"
          variant="text"
          onClick={() => setAdding(true)}
          // As wide as the parts above it, which it adds to.
          className={cn(
            dashedStyle,
            "-mx-space-2 justify-start rounded-md px-space-2",
          )}
        >
          <Plus aria-hidden />
          {t("addPart")}
        </Button>
      )}
    </Panel>
  );
}

function PartEditor({
  part,
  place,
  last,
  arrange,
  arranging,
  terminology,
  justAdded,
}: {
  part: PatternPart;
  /** Among the pattern's parts, from 1. */
  place: number;
  last: boolean;
  arrange: Arrange;
  arranging: boolean;
  terminology: Terminology;
  /** Whether it was just added: its first row is next, once it's shown. */
  justAdded: boolean;
}) {
  const t = useTranslations("Patterns.instructions");
  const [editing, setEditing] = useState(false);
  const [selectedRow, setSelectedRow] = useState<string>();
  const [editingRow, setEditingRow] = useState<string>();
  const [addingRows, setAddingRows] = useState(part.rows.length === 0);
  const target = { of: "part", id: part.id } as const;
  const countsToCheck = part.rows.filter((row) =>
    rowMismatch(row, terminology),
  ).length;

  return (
    <section
      aria-label={part.name}
      // Fades as it's deleted, like a list's item.
      data-list-item
      className={cn(cardStyle, "flex flex-col gap-space-3 p-space-5")}
    >
      {editing ? (
        <PartForm
          target={{ part }}
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-space-2">
          <PartHeading part={part} as="h2" className="text-title-md" />
          <div
            role="group"
            aria-label={t("partActions", { name: part.name })}
            className="flex flex-wrap"
          >
            <IconButton
              icon={Pencil}
              label={t("editPart")}
              onClick={() => setEditing(true)}
            />
            <ArrangeButton
              arrange={arrange}
              fields={target}
              intent="move"
              to={place - 1}
              icon={ArrowUp}
              label={t("moveUp")}
              disabled={arranging || place === 1}
            />
            <ArrangeButton
              arrange={arrange}
              fields={target}
              intent="move"
              to={place + 1}
              icon={ArrowDown}
              label={t("moveDown")}
              disabled={arranging || last}
            />
            <ArrangeButton
              arrange={arrange}
              fields={target}
              intent="duplicate"
              icon={Copy}
              label={t("duplicate")}
              disabled={arranging}
            />
            <ArrangeButton
              arrange={arrange}
              fields={target}
              intent="delete"
              icon={Trash2}
              label={t("delete")}
              disabled={arranging}
              confirm={
                part.rows.length > 0
                  ? t("confirmDeletePart", { name: part.name })
                  : undefined
              }
            />
          </div>
        </div>
      )}
      <CountsToCheck count={countsToCheck} />
      {part.rows.length > 0 && (
        <p className="text-small text-ink-muted">{t("rowsHint")}</p>
      )}
      <ListMotion>
        {part.rows.length > 0 && (
          <ol className="flex flex-col divide-y">
            {part.rows.map((row) => (
              // The same item while it's edited: editing isn't adding.
              <li
                key={row.id}
                data-list-item
                className={
                  editingRow === row.id ? "py-space-3" : "flex flex-col"
                }
              >
                {editingRow === row.id ? (
                  <RowForm
                    target={{ row }}
                    terminology={terminology}
                    onDone={() => setEditingRow(undefined)}
                    onCancel={() => setEditingRow(undefined)}
                  />
                ) : (
                  <RowItem
                    row={row}
                    last={row.number === part.rows.length}
                    selected={selectedRow === row.id}
                    onSelect={() =>
                      setSelectedRow(
                        selectedRow === row.id ? undefined : row.id,
                      )
                    }
                    onEdit={() => setEditingRow(row.id)}
                    arrange={arrange}
                    arranging={arranging}
                    terminology={terminology}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </ListMotion>
      {/* A part without rows always offers to add the first. */}
      {addingRows || part.rows.length === 0 ? (
        <div className="flex flex-col gap-space-3 rounded-card-sm bg-surface-ground p-space-4">
          <p className="font-semibold">
            {t("nextRow", { number: part.rows.length + 1 })}
          </p>
          <RowForm
            target={{ partId: part.id }}
            terminology={terminology}
            focusOnceShown={justAdded}
            // Stays open for the next row, also once the part has its first.
            onDone={() => setAddingRows(true)}
            onCancel={part.rows.length ? () => setAddingRows(false) : undefined}
          />
        </div>
      ) : (
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setAddingRows(true)}
          >
            <Plus aria-hidden />
            {t("addRow")}
          </Button>
        </div>
      )}
    </section>
  );
}

/** A row in its list item: its text, and its actions once selected. */
function RowItem({
  row,
  last,
  selected,
  onSelect,
  onEdit,
  arrange,
  arranging,
  terminology,
}: {
  row: PatternRow;
  last: boolean;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  arrange: Arrange;
  arranging: boolean;
  terminology: Terminology;
}) {
  const t = useTranslations("Patterns.instructions");
  const target = { of: "row", id: row.id } as const;
  const actionsId = useId();
  const mismatch = rowMismatch(row, terminology);

  return (
    <>
      <button
        type="button"
        aria-expanded={selected}
        aria-controls={actionsId}
        onClick={onSelect}
        className="-mx-space-2 flex min-h-control cursor-pointer items-baseline gap-space-3 rounded-md px-space-2 py-2.5 text-left transition-colors duration-motion-fast ease-settle hover:bg-surface-track aria-expanded:bg-surface-track"
      >
        <RowText row={row} />
      </button>
      {mismatch && (
        <CountMismatchWarning
          mismatch={mismatch}
          className="mt-space-1 mb-space-2"
        />
      )}
      {selected && (
        <div
          id={actionsId}
          role="group"
          aria-label={t("rowActions", { number: row.number })}
          className="flex flex-wrap gap-space-2 py-space-2"
        >
          <Button type="button" variant="outline" onClick={onEdit}>
            <Pencil aria-hidden />
            {t("editRow")}
          </Button>
          <ArrangeButton
            arrange={arrange}
            fields={target}
            boxed
            intent="move"
            to={row.number - 1}
            icon={ArrowUp}
            label={t("moveUp")}
            disabled={arranging || row.number === 1}
          />
          <ArrangeButton
            arrange={arrange}
            fields={target}
            boxed
            intent="move"
            to={row.number + 1}
            icon={ArrowDown}
            label={t("moveDown")}
            disabled={arranging || last}
          />
          <ArrangeButton
            arrange={arrange}
            fields={target}
            boxed
            intent="duplicate"
            icon={Copy}
            label={t("duplicate")}
            disabled={arranging}
            labelled
          />
          <ArrangeButton
            arrange={arrange}
            fields={target}
            boxed
            intent="delete"
            icon={Trash2}
            label={t("delete")}
            disabled={arranging}
            labelled
          />
        </div>
      )}
    </>
  );
}

/**
 * Adds a part to the pattern (`patternId`), or edits one (`part`). Kept
 * controlled, so what was typed stays when the save is refused: the form
 * then renders afresh on it (see `useSentValues`).
 */
function PartForm({
  target,
  variant,
  autoFocus,
  onDone,
  onCancel,
}: {
  target: { patternId: string } | { part: PatternPart };
  /** Of its submit button. */
  variant?: "default" | "outline";
  /** Whether its name takes the focus as it opens. */
  autoFocus?: boolean;
  /** Once saved, with the id of the part added, if one was. */
  onDone?: (added?: string) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("Patterns.instructions");
  const tError = useTranslations("Patterns.errors");
  const adding = "patternId" in target;
  const blank = { name: "", repeatCount: "" };
  const [draft, setDraft] = useState(() =>
    adding
      ? blank
      : {
          name: target.part.name,
          repeatCount:
            target.part.repeatCount > 1 ? String(target.part.repeatCount) : "",
        },
  );
  const [state, action, pending] = useSaveAction(
    async (previous: PartFormState, form: FormData): Promise<PartFormState> => {
      const next: PartFormState = await (
        adding ? addPartAction : updatePartAction
      )(previous, form);
      if (!next.error && !next.fieldErrors) {
        if (adding) setDraft(blank);
        onDone?.(next.added);
      }
      return next;
    },
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  const errors = inputMessages(state.fieldErrors, tError);

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-3"
    >
      {adding ? (
        <input type="hidden" name="patternId" value={target.patternId} />
      ) : (
        <input type="hidden" name="id" value={target.part.id} />
      )}
      <div className="grid gap-space-3 @md:grid-cols-[1fr_12rem]">
        <LabeledInput
          label={t("partName")}
          name="name"
          placeholder={t("partNamePlaceholder")}
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          error={errors.name}
          required
          autoFocus={autoFocus}
        />
        <LabeledInput
          label={t("repeatCount")}
          hint={t("repeatCountHint")}
          name="repeatCount"
          // Blank makes one: the example says so.
          number={{ ...countHints, example: 1 }}
          value={draft.repeatCount}
          onChange={(event) =>
            setDraft({ ...draft, repeatCount: event.target.value })
          }
          error={errors.repeatCount}
        />
      </div>
      <PatternFormError code={state.error} />
      <FormButtons
        pending={pending}
        variant={variant}
        label={adding ? t("addPart") : t("save")}
        pendingLabel={adding ? t("addingPart") : t("saving")}
        onCancel={onCancel}
      />
    </form>
  );
}

/**
 * Adds a row at the end of a part (`partId`), or edits one (`row`). After
 * adding, it clears and stays open for the next row. Kept controlled, like
 * the part form.
 */
function RowForm({
  target,
  terminology,
  focusOnceShown = false,
  onDone,
  onCancel,
}: {
  target: { partId: string } | { row: PatternRow };
  terminology: Terminology;
  /** Whether the instruction takes the focus the first time it's in view. */
  focusOnceShown?: boolean;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("Patterns.instructions");
  const tError = useTranslations("Patterns.errors");
  const adding = "partId" in target;
  const blank = { instruction: "", stitchCount: "", note: "" };
  const [draft, setDraft] = useState(() =>
    adding
      ? blank
      : {
          instruction: target.row.instruction,
          stitchCount: target.row.stitchCount?.toString() ?? "",
          note: target.row.note,
        },
  );
  const instructionRef = useRef<HTMLTextAreaElement>(null);
  const [state, action, pending] = useSaveAction(
    async (previous: FormState, form: FormData) => {
      const next = await (adding ? addRowAction : updateRowAction)(
        previous,
        form,
      );
      if (!next.error && !next.fieldErrors) {
        if (adding) {
          setDraft(blank);
          instructionRef.current?.focus();
        }
        onDone?.();
      }
      return next;
    },
    initialState,
    "save-failed",
  );
  const sent = useSentValues(state);
  const formRef = useFocusOnRefusedInput(state);
  // Effects run when a hidden part is shown, also when it's shown again.
  const focused = useRef(false);
  useEffect(() => {
    if (!focusOnceShown || focused.current) return;
    focused.current = true;
    instructionRef.current?.focus();
  }, [focusOnceShown]);
  const errors = inputMessages(state.fieldErrors, tError);
  const instructionId = useId();
  const stitchCountId = useId();
  const noteId = useId();
  const mismatchId = useId();
  const parsed = parseCrochetRow(draft.instruction, terminology);
  const mismatch = countMismatch(parsed, typedCount(draft.stitchCount));

  /** Puts what a stitch bar button types at the instruction's cursor. */
  function insert(insertion: Insertion) {
    const field = instructionRef.current;
    if (!field) return;
    const { value, cursor } = insertNotation(field, insertion);
    // Rendered now, so the cursor goes where the new value has it.
    flushSync(() => setDraft((draft) => ({ ...draft, instruction: value })));
    field.focus();
    field.setSelectionRange(cursor, cursor);
  }

  return (
    <form
      key={sent.key}
      ref={formRef}
      action={action}
      className="flex flex-col gap-space-3"
    >
      {adding ? (
        <input type="hidden" name="partId" value={target.partId} />
      ) : (
        <input type="hidden" name="id" value={target.row.id} />
      )}
      <div className="flex flex-col gap-space-2">
        <Label htmlFor={instructionId}>
          {adding ? t("instruction") : t("row", { number: target.row.number })}
        </Label>
        <Textarea
          ref={instructionRef}
          id={instructionId}
          name="instruction"
          rows={1}
          required
          // Refused, the form renders afresh: focus stays here, as Enter
          // sends from here, unless an input is to be fixed.
          autoFocus={!adding || sent.refused}
          aria-invalid={errors.instruction ? true : undefined}
          aria-describedby={
            errors.instruction ? `${instructionId}-error` : undefined
          }
          placeholder={t("instructionPlaceholder")}
          value={draft.instruction}
          onChange={(event) =>
            setDraft({ ...draft, instruction: event.target.value })
          }
          onKeyDown={(event) => {
            // Enter saves, for typing row after row; Shift+Enter breaks a line.
            // While composing (an IME), Enter picks a candidate instead.
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              // Unlike the disabled button, this would send the row twice.
              if (!pending) event.currentTarget.form?.requestSubmit();
            }
          }}
          className="min-h-control"
        />
        <RefusalMessage
          id={`${instructionId}-error`}
          error={errors.instruction}
        />
        <StitchBar terminology={terminology} onInsert={insert} />
        <RowPreview row={parsed} terminology={terminology} />
      </div>
      <div className="grid grid-cols-[6rem_1fr] gap-space-3">
        <div className="flex flex-col gap-space-2">
          <Label htmlFor={stitchCountId}>{t("stitchCount")}</Label>
          {/* Its message goes under the row, wider than the input. */}
          <NumberInput
            {...countHints}
            id={stitchCountId}
            name="stitchCount"
            aria-invalid={errors.stitchCount ? true : undefined}
            aria-describedby={[
              errors.stitchCount && `${stitchCountId}-error`,
              `${stitchCountId}-hint`,
              mismatch && mismatchId,
            ]
              .filter(Boolean)
              .join(" ")}
            value={draft.stitchCount}
            onChange={(event) =>
              setDraft({ ...draft, stitchCount: event.target.value })
            }
          />
        </div>
        <div className="flex flex-col gap-space-2">
          <Label htmlFor={noteId}>{t("note")}</Label>
          <Input
            id={noteId}
            name="note"
            placeholder={t("notePlaceholder")}
            value={draft.note}
            onChange={(event) =>
              setDraft({ ...draft, note: event.target.value })
            }
          />
        </div>
        <RefusalMessage
          id={`${stitchCountId}-error`}
          error={errors.stitchCount}
          className="col-span-2 -mt-1"
        />
        <p
          id={`${stitchCountId}-hint`}
          className="col-span-2 -mt-1 text-caption text-ink-muted"
        >
          {t("stitchCountHint")}
        </p>
        {mismatch && (
          <CountMismatchWarning
            id={mismatchId}
            mismatch={mismatch}
            className="col-span-2"
          />
        )}
      </div>
      <PatternFormError code={state.error} />
      <FormButtons
        pending={pending}
        label={adding ? t("addRow") : t("save")}
        pendingLabel={adding ? t("addingRow") : t("saving")}
        onCancel={onCancel}
      />
    </form>
  );
}

function FormButtons({
  pending,
  variant = "outline",
  label,
  pendingLabel,
  onCancel,
}: {
  pending: boolean;
  variant?: "default" | "outline";
  label: string;
  pendingLabel: string;
  onCancel?: () => void;
}) {
  const t = useTranslations("Patterns.instructions");
  return (
    <div className="flex flex-wrap gap-space-3">
      <Button type="submit" variant={variant} disabled={pending}>
        {pending ? pendingLabel : label}
      </Button>
      {onCancel && (
        <Button type="button" variant="text" onClick={onCancel}>
          {t("cancel")}
        </Button>
      )}
    </div>
  );
}
