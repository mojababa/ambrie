import type { Page } from "@playwright/test";

/** The figure a term stands for on the page, among its totals or stock. */
export const figure = (page: Page, term: string) =>
  page.getByRole("main").locator(`dt:text-is("${term}") + dd`);
