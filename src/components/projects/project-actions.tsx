"use client";

import { useTranslations } from "next-intl";
import { startTransition, useId } from "react";

import {
  projectAction,
  type FormState,
} from "@/app/[locale]/(app)/projects/actions";
import { useSentValues } from "@/components/app/use-sent-values";
import { useSaveAction } from "@/components/forms/use-save-action";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useToastAfter } from "@/components/ui/toast";
import { canMove, projectStatuses, type ProjectStatus } from "@/lib/projects";

import { MoveConfirmation } from "./move-confirmation";
import { ProjectFormError } from "./project-form-error";
import { ShortfallWarning } from "./shortfall-warning";
import { useMoveAction } from "./use-move-action";

const initialState: FormState = { error: null };

/**
 * Moves the project to another column, as dragging its card on the board
 * does: for when dragging isn't handy. Lists only the columns it can move
 * to. A move into or out of Done or Sold is confirmed in a dialog first.
 */
export function ProjectMove({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: ProjectStatus;
}) {
  const t = useTranslations("Projects");
  const [state, action, pending] = useMoveAction();
  // Moving saves where it is, without a redirect: a finish shows its toast
  // (and the finished moment) as the state comes back.
  useToastAfter(state);
  const sent = useSentValues(state);
  // A move asked to be confirmed hasn't been made: the dialog holds it.
  const chosen = state.confirm ? undefined : sent.value("to");
  const selectId = useId();
  const targets = projectStatuses.filter(
    (to) => to === status || canMove(status, to),
  );

  return (
    <>
      <form
        // Keyed by status: the select starts afresh on the new column, or on
        // the one chosen when the move was refused.
        key={`${status}.${sent.key}`}
        action={action}
        className="flex flex-col gap-space-2"
      >
        <input type="hidden" name="id" value={id} />
        <Label htmlFor={selectId}>{t("project.status")}</Label>
        <div className="flex flex-wrap gap-space-3">
          <NativeSelect
            id={selectId}
            name="to"
            defaultValue={chosen ?? status}
            disabled={targets.length < 2}
          >
            {targets.map((to) => (
              <NativeSelectOption key={to} value={to}>
                {t(`statuses.${to}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button
            type="submit"
            variant="outline"
            disabled={pending || targets.length < 2}
          >
            {pending ? t("moving") : t("project.move")}
          </Button>
        </div>
        {!state.confirm && <ProjectFormError code={state.error} />}
        <ShortfallWarning shortfalls={state.shortfalls} />
      </form>
      <MoveConfirmation
        state={state}
        name={name}
        pending={pending}
        confirm={(form) => startTransition(() => action(form))}
      />
    </>
  );
}

/** Duplicate and delete, for a project. Deleting asks first. */
export function ProjectLifecycleButtons({ id }: { id: string }) {
  const t = useTranslations("Projects.project");
  const [state, action, pending] = useSaveAction(
    projectAction,
    initialState,
    "save-failed",
  );

  return (
    <form action={action} className="flex flex-col gap-space-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-space-3">
        <Button
          type="submit"
          name="intent"
          value="duplicate"
          variant="outline"
          disabled={pending}
        >
          {t("duplicate")}
        </Button>
        <Button
          type="submit"
          name="intent"
          value="delete"
          variant="destructive"
          disabled={pending}
          onClick={(event) => {
            if (!window.confirm(t("confirmDelete"))) event.preventDefault();
          }}
        >
          {t("delete")}
        </Button>
      </div>
      <p className="max-w-prose text-caption text-ink-muted">
        {t("duplicateHint")}
      </p>
      <ProjectFormError code={state.error} />
    </form>
  );
}
