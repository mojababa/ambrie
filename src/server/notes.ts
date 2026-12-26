/**
 * Notes as stored: the lines as they were written, without the blank ones
 * around them.
 */
export function tidyNotes(notes: string): string {
  return notes.replace(/^\s*\n|\s+$/g, "");
}
