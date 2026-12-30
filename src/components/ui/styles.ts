// Looks shared by elements that aren't components of their own.

/** A soft, flat card on the page. */
export const cardStyle = "rounded-card border bg-surface-card text-ink";

/**
 * The lines of a row in a `cardStyle` list that has columns where there's
 * room: under it and, between columns, on its right. The list cuts off those
 * at its own edges (`overflow-hidden`), where they'd double its border.
 */
export const columnRowStyle = "-mb-px border-b shadow-[1px_0_0_var(--border)]";

/** A list as one card, a row per item. */
export const listStyle = `flex flex-col divide-y ${cardStyle}`;

/** A list inside a card or `Panel`, a row per item, with a line above each. */
export const panelListStyle = "flex flex-col divide-y border-t";

/**
 * A dashed outline: room for something that isn't there yet. 1.5px is the
 * design system's own; it has no token.
 */
export const dashedStyle = "border-[1.5px] border-dashed border-border-strong";

/** The dashed box for adding to a list. */
export const addBoxStyle = `rounded-card p-space-4 ${dashedStyle}`;

/**
 * The frame of a maker's photo, which fills it, cropped (`object-cover`):
 * a soft 4:3 card or, for a finished piece, an `arch` at 4:5, its
 * top a true half circle at any size.
 */
export const photoFrameStyle = (arch: boolean) =>
  arch
    ? "aspect-4/5 rounded-t-[50%_40%] rounded-b-card border"
    : "aspect-4/3 rounded-card-sm border";

/** The heading of a group of things, small and in capitals. */
export const eyebrowStyle = "font-sans text-eyebrow text-ink-muted uppercase";

/** A form's short inputs, side by side as far as they fit. */
export const inputGridStyle =
  "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-space-4";

/** A link in running text. */
export const linkStyle =
  "font-semibold text-pink-deep underline underline-offset-4 transition-colors duration-motion-fast ease-settle hover:text-ink";

/** What opens a `<details>`, as its `<summary>`. */
export const summaryStyle =
  "min-h-control cursor-pointer py-space-3 text-small font-semibold text-pink-deep transition-colors duration-motion-fast ease-settle hover:text-ink";

/** The name of what a list item leads to. */
export const itemLinkStyle =
  "font-medium break-words underline-offset-4 hover:underline";

/** The same, for a link that covers the nearest positioned element around it. */
export const coveringLinkStyle = `${itemLinkStyle} after:absolute after:inset-0`;
