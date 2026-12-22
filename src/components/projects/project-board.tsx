"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  startTransition,
  useActionState,
  useId,
  useOptimistic,
  useState,
} from "react";

import {
  moveProjectAction,
  type MoveState,
} from "@/app/[locale]/(app)/projects/actions";
import { StoredImage } from "@/components/app/stored-image";
import { useNow } from "@/components/app/use-now";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  cardStyle,
  itemLinkStyle,
  photoFrameStyle,
} from "@/components/ui/styles";
import { useToastAfter } from "@/components/ui/toast";
import { startOfDay, today } from "@/lib/dates";
import {
  canMove,
  isFinished,
  isProjectStatus,
  projectStatuses,
  reserves,
  type ProjectStatus,
} from "@/lib/projects";
import { cn } from "@/lib/utils";
import type { ProjectCard } from "@/server/projects/projects";

import { MoveConfirmation } from "./move-confirmation";
import { ProjectFormError } from "./project-form-error";
import { ShortfallWarning } from "./shortfall-warning";

const initialState: MoveState = { error: null };

type Board = Record<ProjectStatus, ProjectCard[]>;
type Move = { id: string; to: ProjectStatus };

/** The card `id` on `board`, if it is there. */
function cardOn(board: Board, id: UniqueIdentifier) {
  return Object.values(board)
    .flat()
    .find((card) => card.id === id);
}

/** `board` with the card `id` moved to the top of column `to`. */
function moved(board: Board, { id, to }: Move): Board {
  const card = cardOn(board, id);
  if (!card) return board;
  const next = Object.fromEntries(
    projectStatuses.map((status) => [
      status,
      board[status].filter((candidate) => candidate.id !== id),
    ]),
  ) as Board;
  next[to] = [{ ...card, status: to, touchedAt: new Date() }, ...next[to]];
  return next;
}

/**
 * Moves a card dragged by keyboard to the next column left or right that
 * takes it, rather than a few pixels at a time.
 */
const nextColumn: KeyboardCoordinateGetter = (
  event,
  { currentCoordinates, context },
) => {
  const by =
    event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  const { collisionRect, droppableRects, droppableContainers } = context;
  if (!by || !collisionRect) return undefined;
  const center = collisionRect.left + collisionRect.width / 2;
  const target = droppableContainers
    .getEnabled()
    .flatMap((column) => {
      const rect = droppableRects.get(column.id);
      return rect ? [rect.left + rect.width / 2 - center] : [];
    })
    .filter((distance) => distance * by > 1)
    .sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  if (target === undefined) return undefined;
  return { x: currentCoordinates.x + target, y: currentCoordinates.y };
};

/**
 * The project board: a fixed column per status, with each project's card
 * dragged to another column to move it (by mouse, by touch after a short
 * press, or by keyboard). Columns the project state machine doesn't allow
 * from the card's dim while it is dragged, and refuse it. A move into or
 * out of Done or Sold is confirmed in a dialog first.
 */
export function ProjectBoard({ board }: { board: Board }) {
  const t = useTranslations("Projects");
  const [state, action, pending] = useActionState(
    moveProjectAction,
    initialState,
  );
  // Moving saves where it is, without a redirect: a finish shows its toast
  // (and the finished moment) as the state comes back.
  useToastAfter(state);
  const [shown, moveShown] = useOptimistic(board, moved);
  const [dragged, setDragged] = useState<ProjectCard>();
  const tDnd = useTranslations("Projects.dnd");
  /** The names a screen reader announces for the card `id` and column. */
  const named = (id: UniqueIdentifier, column?: UniqueIdentifier) => ({
    name: cardOn(shown, id)?.name ?? "",
    column: isProjectStatus(column) ? t(`statuses.${column}`) : "",
  });
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      tDnd("pickedUp", named(active.id, cardOn(shown, active.id)?.status)),
    onDragOver: ({ active, over }) =>
      over
        ? tDnd("over", named(active.id, over.id))
        : tDnd("overNothing", named(active.id)),
    onDragEnd: ({ active, over }) =>
      over
        ? tDnd("dropped", named(active.id, over.id))
        : tDnd("stayed", named(active.id, cardOn(shown, active.id)?.status)),
    onDragCancel: ({ active }) =>
      tDnd("cancelled", named(active.id, cardOn(shown, active.id)?.status)),
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short press first, so a swipe still scrolls the page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: nextColumn }),
  );

  function start(event: DragStartEvent) {
    setDragged(cardOn(shown, event.active.id));
  }

  function end(event: DragEndEvent) {
    setDragged(undefined);
    const card = cardOn(shown, event.active.id);
    const to = event.over?.id;
    if (!card || !isProjectStatus(to) || !canMove(card.status, to)) return;
    const form = new FormData();
    form.set("id", card.id);
    form.set("to", to);
    send(form);
  }

  /** Sends the move `form` asks for, showing it made meanwhile. */
  function send(form: FormData) {
    const id = String(form.get("id"));
    const to = form.get("to");
    startTransition(() => {
      if (isProjectStatus(to)) moveShown({ id, to });
      action(form);
    });
  }

  return (
    <DndContext
      id={useId()}
      sensors={sensors}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: tDnd("instructions") },
      }}
      onDragStart={start}
      onDragEnd={end}
      onDragCancel={() => setDragged(undefined)}
    >
      {!state.confirm && <ProjectFormError code={state.error} />}
      <ShortfallWarning shortfalls={state.shortfalls} />
      <MoveConfirmation
        state={state}
        name={
          state.confirm ? (cardOn(board, state.confirm.id)?.name ?? "") : ""
        }
        pending={pending}
        confirm={send}
      />
      <div
        aria-label={t("boardLabel")}
        role="region"
        className="-mx-4 flex snap-x scroll-px-space-4 gap-space-3 overflow-x-auto px-space-4 pb-space-2 sm:mx-0 sm:scroll-px-0 sm:px-0"
      >
        {projectStatuses.map((status) => (
          <Column
            key={status}
            status={status}
            cards={shown[status]}
            refuses={dragged ? !canMove(dragged.status, status) : false}
            draggedFrom={dragged?.status}
          />
        ))}
      </div>
      <DragOverlay>{dragged && <CardBody card={dragged} lifted />}</DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  cards,
  refuses,
  draggedFrom,
}: {
  status: ProjectStatus;
  cards: ProjectCard[];
  /** Whether the card being dragged can't move here. */
  refuses: boolean;
  draggedFrom?: ProjectStatus;
}) {
  const t = useTranslations("Projects");
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    disabled: refuses,
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={t(`statuses.${status}`)}
      className={cn(
        "flex w-72 shrink-0 snap-start flex-col gap-space-3 rounded-panel border bg-surface-sidebar p-space-3 transition-[opacity,background-color,border-color] duration-motion-fast ease-settle",
        refuses && draggedFrom !== status && "opacity-40",
        isOver && !refuses && "border-pink-deep bg-pink-tint",
      )}
    >
      <h2 className="flex items-baseline justify-between gap-space-2 px-space-1 text-title-sm">
        {t(`statuses.${status}`)}
        <span aria-hidden className="text-small text-ink-muted tabular-nums">
          {cards.length}
        </span>
      </h2>
      {cards.length ? (
        <ul className="flex flex-col gap-space-3">
          {cards.map((card) => (
            <DraggableCard key={card.id} card={card} />
          ))}
        </ul>
      ) : (
        <p className="px-space-1 py-space-2 text-small text-ink-muted">
          {t("emptyColumn")}
        </p>
      )}
    </section>
  );
}

/**
 * A card that mouse and touch drag as a whole, and the keyboard through
 * its grip: keys pressed on the card's link must still follow it.
 */
function DraggableCard({ card }: { card: ProjectCard }) {
  const t = useTranslations("Projects");
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } =
    useDraggable({ id: card.id });
  const { onKeyDown, ...pointer } = listeners ?? {};

  return (
    <li
      ref={setNodeRef}
      {...pointer}
      className={cn("relative", isDragging && "opacity-30")}
    >
      <CardBody card={card} />
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        onKeyDown={onKeyDown as React.KeyboardEventHandler | undefined}
        aria-label={t("moveCard", { name: card.name })}
        className="absolute top-2.5 right-0 flex size-control cursor-grab items-center justify-center rounded-md text-ink-muted transition-colors duration-motion-fast ease-settle hover:text-ink"
      >
        <GripVertical aria-hidden className="size-4" />
      </button>
    </li>
  );
}

/**
 * What a card shows, the design system's ProjectCard: a band of its main
 * material's colour, its cover photo, its name, linking to it, the current
 * step and progress while it isn't finished, its client and due date, and
 * when it was last worked on.
 */
function CardBody({ card, lifted }: { card: ProjectCard; lifted?: boolean }) {
  const t = useTranslations("Projects");
  const format = useFormatter();
  const finished = isFinished(card.status);
  const workInProgress = reserves(card.status);
  const { step, progress } = card;
  return (
    <div
      className={cn(
        cardStyle,
        "cursor-grab touch-manipulation overflow-hidden rounded-card-lg text-small transition-[scale] duration-motion-fast ease-settle select-none [-webkit-touch-callout:none]",
        !lifted && "motion-safe:active:scale-press-scale",
        lifted && "cursor-grabbing shadow-toast",
      )}
    >
      {/* The band's height and the spacing below are the design system's
          own; neither has a token. */}
      <div
        aria-hidden
        className="h-2.5 bg-pink"
        style={card.color ? { backgroundColor: card.color } : undefined}
      />
      <div className="flex flex-col gap-2.5 px-space-5 pt-4.5 pb-space-5">
        <div className="flex items-center gap-space-3 pr-space-5">
          {card.coverId && (
            // Decorates the name beside it.
            <StoredImage
              fileId={card.coverId}
              alt=""
              loading="lazy"
              draggable={false}
              className={cn(
                photoFrameStyle(finished),
                "shrink-0 object-cover",
                finished ? "w-11 rounded-b-[6px]" : "w-16 rounded-sm",
              )}
            />
          )}
          <Link
            href={`/projects/${card.id}`}
            className={cn(itemLinkStyle, "min-w-0 font-heading text-title-md")}
            draggable={false}
          >
            {card.name}
          </Link>
        </div>
        {!finished && (step || card.rowCounter > 0) && (
          <span className="break-words text-ink-secondary">
            {step
              ? t("progress.step", {
                  part:
                    step.instance === null
                      ? step.part
                      : t("project.instance", {
                          name: step.part,
                          number: step.instance,
                        }),
                  row: step.row,
                  rows: step.rows,
                })
              : t("progress.rowsWorked", { count: card.rowCounter })}
          </span>
        )}
        {!finished && progress.rows > 0 && (
          <>
            <ProgressBar done={progress.rowsDone} total={progress.rows} />
            <span className="sr-only">{t("progress.summary", progress)}</span>
          </>
        )}
        {(card.clientName || card.dueDate) && (
          <div className="flex flex-col gap-0.5 break-words text-ink-secondary">
            {card.clientName && (
              <span>{t("cardFor", { client: card.clientName })}</span>
            )}
            {card.dueDate && (
              <span>
                {t("cardDue", {
                  date: format.dateTime(startOfDay(card.dueDate), {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }),
                })}
              </span>
            )}
          </div>
        )}
        {card.workedAt && <WorkedOn at={card.workedAt} />}
        {workInProgress && <StillHere since={card.touchedAt} />}
      </div>
    </div>
  );
}

/**
 * "Worked on yesterday", or the date once a week has passed: by the days
 * of the device's time zone, so only once it is known.
 */
function WorkedOn({ at }: { at: Date }) {
  const t = useTranslations("Projects");
  const format = useFormatter();
  const now = useNow();
  if (now === null) return null;
  const thisDay = startOfDay(today(new Date(now)));
  // Never ahead of today, should the device's clock run slow.
  const day = new Date(
    Math.min(startOfDay(today(at)).getTime(), thisDay.getTime()),
  );
  const daysAgo = (thisDay.getTime() - day.getTime()) / 86_400_000;
  return (
    <span className="text-caption text-ink-muted">
      {daysAgo < 7
        ? t("workedOnDaysAgo", { days: daysAgo })
        : t("workedOn", {
            date: format.dateTime(day, {
              dateStyle: "medium",
              timeZone: "UTC",
            }),
          })}
    </span>
  );
}

/** How long a work in progress goes untouched before its card says so. */
const longGapDays = 60;

/**
 * A kind word on a work in progress untouched `since` months ago: it's
 * welcome back, never late.
 */
function StillHere({ since }: { since: Date }) {
  const t = useTranslations("Projects");
  const now = useNow();
  if (now === null) return null;
  if (now - since.getTime() < longGapDays * 86_400_000) return null;
  return <span className="text-caption text-ink-muted">{t("stillHere")}</span>;
}
