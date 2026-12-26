/**
 * The drawings that can stand for a category's materials, in a variant's
 * colour. They decide only what is drawn, never how anything behaves.
 */
export const placeholders = ["yarn", "hook"] as const;

export type Placeholder = (typeof placeholders)[number];
