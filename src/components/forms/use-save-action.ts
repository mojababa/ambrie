import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";
import { useActionState } from "react";

import { refusal } from "@/lib/sent-values";

/**
 * `useActionState` for a form that saves with `action`. When the save fails
 * unexpectedly (the connection drops, or the server fails), the form gets
 * the error `failed`, with what it sent, instead of an error page taking
 * the page's place: the user's work stays, to send again. `keep` picks what
 * else stays of the state the form was sent from.
 */
export function useSaveAction<S extends { error: string | null }>(
  action: (previous: Awaited<S>, form: FormData) => Promise<S>,
  initialState: Awaited<S>,
  failed: NonNullable<S["error"]>,
  keep?: (previous: Awaited<S>, form: FormData) => Partial<S>,
) {
  async function save(previous: Awaited<S>, form: FormData): Promise<S> {
    try {
      return await action(previous, form);
    } catch (error) {
      // Next.js redirects by throwing, too.
      unstable_rethrow(error);
      // The page is from before a deploy, or its session ended: sending it
      // again never works, and the error page offers the reload that does.
      if (unstable_isUnrecognizedActionError(error)) throw error;
      console.error(error);
      const state = { ...keep?.(previous, form), ...refusal(failed, form) };
      return state as unknown as S;
    }
  }
  return useActionState<S, FormData>(
    // On the server, the server action itself: with it, the form works
    // before the page is interactive.
    typeof window === "undefined" ? action : save,
    initialState,
  );
}
