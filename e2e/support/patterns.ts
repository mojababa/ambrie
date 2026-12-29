import { expect, type Page } from "@playwright/test";

import { newMaker } from "./account";

// Adding a pattern, and its edit page, in English.

/** The address of a pattern's edit page, on Parts. */
export const editUrl = /\/patterns\/[0-9a-f-]{36}\/edit$/;

/** Adds a pattern, which opens its edit page, on Parts. */
export async function newPattern(page: Page, name = "Sleepy bunny") {
  await page.goto("/patterns/new");
  await submitNewPattern(page, name);
}

/** A new maker's new pattern, on its edit page. */
export async function startPattern(page: Page) {
  await newMaker(page);
  await newPattern(page);
}

/** Fills in and sends the form for a new pattern, once it's open. */
export async function submitNewPattern(page: Page, name = "Sleepy bunny") {
  const main = page.getByRole("main");
  await main.getByLabel("Name").fill(name);
  await main.getByRole("button", { name: "Add pattern" }).click();
  await expect(page).toHaveURL(editUrl);
  await expect(main.getByRole("heading", { level: 1, name })).toBeVisible();
}

/** Opens the pattern's edit page from its own page, on Parts. */
export async function editPattern(page: Page) {
  await page
    .getByRole("main")
    .getByRole("link", { name: "Edit", exact: true })
    .click();
  await expect(page).toHaveURL(editUrl);
}

/** Opens the pattern's own page, the preview, from its edit page. */
export const backToPattern = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("link", { name: "Preview", exact: true })
    .click();

/** The button of a section of the edit page. */
export const sectionButton = (
  page: Page,
  name: "Calls for" | "Gauge" | "Abbreviations" | "Parts" | "Finishing",
) =>
  page
    .getByRole("group", { name: "Sections" })
    .getByRole("button", { name, exact: true });

/** The button that marks the pattern Tested, on its edit page. */
export const testedButton = (page: Page) =>
  page.getByRole("main").getByRole("button", { name: "Tested", exact: true });

/** Marks the pattern Tested, on its edit page, and waits for it to save. */
export async function markTested(page: Page) {
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await testedButton(page).click();
  await saved;
  await expect(testedButton(page)).toHaveAttribute("aria-pressed", "true");
}

/** The link to a view of the pattern list, with how many patterns it has. */
export const viewLink = (page: Page, name: "Ready to make" | "In the making") =>
  page
    .getByRole("navigation", { name: "Which patterns" })
    .getByRole("link", { name });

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

/** Adds a row, with a `note` if any, to the open part, called `part`. */
export async function addRow(
  page: Page,
  part: string,
  instruction: string,
  note = "",
) {
  const open = region(page, part);
  await open.getByLabel("Instruction").fill(instruction);
  await open.getByRole("textbox", { name: "Note" }).fill(note);
  await open.getByRole("button", { name: "Add row" }).click();
  await expect(open.getByLabel("Instruction")).toHaveValue("");
}

/** Writes one of the pattern's texts in its section, and saves it. */
export async function writeText(
  page: Page,
  section: "Gauge" | "Abbreviations" | "Finishing",
  text: string,
) {
  await sectionButton(page, section).click();
  await region(page, section).getByRole("textbox").fill(text);
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  const save = region(page, section).getByRole("button", {
    name: `Save ${section.toLowerCase()}`,
  });
  await save.click();
  await (await saved).finished();
  // "Saving…" until then.
  await expect(save).toBeEnabled();
}
