import {
  moveProjectAction,
  type MoveState,
} from "@/app/[locale]/(app)/projects/actions";
import { useSaveAction } from "@/components/forms/use-save-action";
import { confirmsMove } from "@/lib/projects";

const initialState: MoveState = { error: null };

/**
 * The action state of moving a project, which `MoveConfirmation` asks to
 * confirm. A confirmation whose save fails stays to be confirmed.
 */
export function useMoveAction() {
  return useSaveAction(
    moveProjectAction,
    initialState,
    "save-failed",
    (previous, form) =>
      confirmsMove(form) ? { confirm: previous.confirm } : {},
  );
}
