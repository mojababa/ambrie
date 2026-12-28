import type { Page } from "@playwright/test";

// A list's search and Filter panel, in English.

export const search = (page: Page) =>
  page.getByRole("searchbox", { name: "Search" });

/** The button that opens the panel, and counts the filters that are on. */
export const filterButton = (page: Page) =>
  page.getByRole("button", { name: /^Filter\b/ });

export const panel = (page: Page) =>
  page.getByRole("dialog", { name: "Filters" });

/** The chips of the filters that are on. */
export const activeFilters = (page: Page) =>
  page.getByRole("list", { name: "Filters that are on" });
