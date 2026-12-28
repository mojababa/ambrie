import { expect, type Page } from "@playwright/test";

// A pattern's edit page, in English.

/** Opens the pattern's edit page from its own page, on Parts. */
export async function editPattern(page: Page) {
  await page
    .getByRole("main")
    .getByRole("link", { name: "Edit", exact: true })
    .click();
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}\/edit$/);
}

/** The button of a section of the edit page. */
export const sectionButton = (
  page: Page,
  name: "Calls for" | "Gauge" | "Abbreviations" | "Parts" | "Finishing",
) =>
  page
    .getByRole("group", { name: "Sections" })
    .getByRole("button", { name, exact: true });

/** A part of the page by its name: a panel, or the open part. */
export const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

/** The list of parts. */
export const partList = (page: Page) => region(page, "Parts");

/** Opens a part from the list. */
export async function openPart(page: Page, name: string) {
  await partList(page)
    .getByRole("button", { name: new RegExp(`^${name}\\b`) })
    .click();
  await expect(region(page, name)).toBeVisible();
}

/** Adds a part at the end of the list, which opens it. */
export async function addPart(page: Page, name: string, howMany = "") {
  await expect(partList(page)).toBeVisible();
  const form = partList(page).getByRole("region", { name: "Add part" });
  // The first part's form is open already.
  if (await form.isHidden()) {
    await partList(page).getByRole("button", { name: "Add part" }).click();
  }
  await form.getByLabel("Part name").fill(name);
  await form.getByLabel("How many to make").fill(howMany);
  await form.getByRole("button", { name: "Add part" }).click();
  await expect(region(page, name)).toBeVisible();
}
