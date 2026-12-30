import type { PatternText } from "@/lib/patterns";
import type { WorkspaceContext } from "@/server/context";
import {
  createPattern,
  setPatternTested,
  updatePatternDetails,
  updatePatternLinks,
  updatePatternTexts,
} from "@/server/patterns/patterns";
import type { Result } from "@/server/result";

/** A pattern as typed in its forms: blank but for its name, unless given. */
type PatternInput = {
  name: string;
  difficulty?: string;
  estimatedHours?: string;
  links?: readonly { url: string; label: string }[];
  tested?: boolean;
} & Partial<Record<PatternText, string>>;

/**
 * Adds a pattern with more than a name, as its maker does: by its name, then
 * each of the rest on its own. For tests about something else to use; one
 * that needs only a name can call `createPattern`. Gives its id.
 */
export async function patternWith(
  ctx: WorkspaceContext,
  {
    name,
    difficulty = "",
    estimatedHours = "",
    links,
    tested,
    ...texts
  }: PatternInput,
): Promise<string> {
  const { id } = saved(await createPattern(ctx, { name }));
  if (difficulty || estimatedHours) {
    saved(
      await updatePatternDetails(ctx, { id, name, difficulty, estimatedHours }),
    );
  }
  if (Object.values(texts).some(Boolean)) {
    saved(await updatePatternTexts(ctx, { id, ...texts }));
  }
  if (links) saved(await updatePatternLinks(ctx, { id, links }));
  if (tested) saved(await setPatternTested(ctx, { id, tested }));
  return id;
}

function saved<T>(result: Result<T, string, string>): T {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.value;
}
