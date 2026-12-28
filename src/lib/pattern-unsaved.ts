import { isBlankLink, linkUrl, type TypedLink } from "./pattern-links";
import { patternTexts, trimText, type PatternText } from "./patterns";

/** What of a pattern is typed first and saved after: its texts and links. */
export type PatternWriting = Record<PatternText, string> & {
  links: TypedLink[];
};

/**
 * Whether saving what's `typed` would change what's `saved`, or be refused.
 * Both are compared as they'd be kept, so what saving leaves out (blank
 * lines around a text, blank rows among the links) is no change. A text
 * that can't be typed yet, as its box isn't there, is left out of `typed`.
 */
export function hasUnsaved(
  typed: Partial<Record<PatternText, string>> & Pick<PatternWriting, "links">,
  saved: PatternWriting,
): boolean {
  const textChanged = patternTexts.some(
    (name) => asKept(typed[name] ?? saved[name]) !== asKept(saved[name]),
  );
  if (textChanged) return true;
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
