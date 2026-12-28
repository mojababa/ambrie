import { isBlankLink, linkUrl } from "./pattern-links";
import { patternTexts, trimText, type PatternText } from "./patterns";

type Link = { url: string; label: string };

/** What of a pattern is typed first and saved after: its texts and links. */
export type PatternWriting = Record<PatternText, string> & { links: Link[] };

/**
 * Whether saving what's `typed` would change what's `saved`, or be refused.
 * Both are compared as they'd be kept, so what saving leaves out (blank
 * lines around a text, blank rows among the links) is no change.
 */
export function hasUnsaved(
  typed: PatternWriting,
  saved: PatternWriting,
): boolean {
  if (patternTexts.some((name) => asKept(typed[name]) !== asKept(saved[name])))
    return true;
  const links = typed.links.filter((link) => !isBlankLink(link));
  return (
    links.length !== saved.links.length ||
    links.some(({ url, label }, index) => {
      const kept = saved.links[index];
      return linkUrl(url) !== kept.url || label.trim() !== kept.label;
    })
  );
}

/** Forms send line breaks as \r\n, which are kept; a text box gives \n. */
const asKept = (text: string) => trimText(text).replaceAll("\r\n", "\n");
