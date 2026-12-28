import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";
import {
  addPart,
  editUrl,
  markTested,
  newPattern,
  region,
  startPattern,
  testedButton,
  viewLink,
} from "./support/patterns";

// The pattern list's two views, and Tested, which decides between them.

const main = (page: Page) => page.getByRole("main");

/** The list shows just these patterns. */
const expectListed = (page: Page, ...names: string[]) =>
  expect(main(page).getByRole("listitem").getByRole("heading")).toHaveText(
    names,
  );

test("Tested moves a pattern to Ready to make, and back", async ({ page }) => {
  await startPattern(page);
  const edit = page.url();
  const note = main(page).getByText("This pattern is still in the making");

  // With nothing tested yet, Ready to make leads to what's in the making.
  await page.goto("/patterns");
  await expect(viewLink(page, "Ready to make")).toHaveText("Ready to make 0");
  await expect(viewLink(page, "Ready to make")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(main(page)).toContainText("Nothing ready to make yet.");
  await expect(main(page)).toContainText("1 pattern is in the making.");
  await page.getByRole("link", { name: "See what's in the making" }).click();
  await expect(page).toHaveURL("/patterns?view=making");
  await expectListed(page, "Sleepy bunny");
  await page.getByRole("link", { name: "Sleepy bunny" }).click();
  await expect(page).toHaveURL(editUrl);
  await page.getByRole("link", { name: "Back to the pattern" }).click();
  await expect(note).toBeVisible();

  // It saves at once, by keyboard too, and is still on after a reload.
  await page.goto(edit);
  await expect(testedButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(testedButton(page).locator("svg")).toHaveCount(0);
  await markTested(page);
  await expect(testedButton(page).locator("svg")).toBeVisible();
  await expect(testedButton(page)).toBeFocused();
  await page.reload();
  await expect(testedButton(page)).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("link", { name: "Back to the pattern" }).click();
  await expect(
    page.getByRole("link", { name: "Start a project" }),
  ).toBeVisible();
  await expect(note).toBeHidden();
  await page.getByRole("link", { name: "All patterns" }).click();
  await expect(viewLink(page, "Ready to make")).toHaveText("Ready to make 1");
  await expectListed(page, "Sleepy bunny");
  await viewLink(page, "In the making").click();
  await expect(main(page)).toContainText("Nothing in the making.");

  // When it can't be saved, it says so and is on again.
  await page.goto(edit);
  await page.route("**/patterns/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await testedButton(page).click();
  await expect(main(page).getByRole("alert")).toBeVisible();
  await expect(testedButton(page)).toHaveAttribute("aria-pressed", "true");
  await page.unroute("**/patterns/**");
  await testedButton(page).focus();
  await page.keyboard.press("Space");
  await expect(main(page).getByRole("alert")).toBeHidden();
  await expect(testedButton(page)).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "Back to the pattern" }).click();
  await expect(note).toBeVisible();
});

test("a card says how far its pattern is, and opens it", async ({ page }) => {
  await startPattern(page);
  const card = main(page).getByRole("listitem");
  const name = card.getByRole("link", { name: "Sleepy bunny", exact: true });
  /** Clicks the card's corner, away from its name. */
  const clickCard = () => card.click({ position: { x: 4, y: 40 } });

  // In the making: how far it's written, and what to check.
  await page.goto("/patterns?view=making");
  await expect(card).toContainText("No written instructions yet.");
  await clickCard();
  await expect(page).toHaveURL(editUrl);
  await addPart(page, "Head");
  const head = region(page, "Head");
  await head.getByLabel("Instruction").fill("6 sc in MR");
  await head.getByLabel("Stitches").fill("7");
  await head.getByRole("button", { name: "Add row" }).click();
  // Saved: the form is empty again, and the warning is the row's own.
  await expect(head.getByLabel("Instruction")).toHaveValue("");
  await expect(
    head.getByText("The stitches add up to 6, not 7."),
  ).toBeVisible();
  await page.goto("/patterns?view=making");
  await expect(card).toContainText("Written rows");
  await expect(card).toContainText("1 part · 1 row");
  await expect(card).toContainText("1 count to check");
  await expect(card.getByRole("link")).toHaveCount(1);
  await name.click();
  await markTested(page);

  // Ready to make: how often it's been made, and a way to start.
  await page.goto("/patterns");
  await expect(card).toContainText("Not made yet");
  await clickCard();
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await page.goBack();
  await name.focus();
  await page.keyboard.press("Tab");
  await expect(
    card.getByRole("link", { name: "Start a project from Sleepy bunny" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByLabel("Pattern", { exact: true }).locator("option:checked"),
  ).toHaveText("Sleepy bunny");
  await page.getByRole("button", { name: "Start project" }).click();
  await page.getByLabel("Column").selectOption({ label: "In progress" });
  await page.getByRole("button", { name: "Move" }).click();
  await expect(main(page)).toContainText("In progress · From the pattern");
  await page.goto("/patterns");
  await expect(card).toContainText("On your hook now");
});

test("the search and filters stay when switching views", async ({ page }) => {
  await newMaker(page);
  for (const name of ["Sleepy bunny", "Bunny blanket", "Whale"]) {
    await newPattern(page, name);
    if (name === "Sleepy bunny") await markTested(page);
  }
  await newPattern(page, "Old bunny");
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("This pattern is archived.")).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search" });
  const archived = page.getByLabel("Show only archived");
  const filter = page.getByRole("button", { name: "Filter", exact: true });

  // The buttons count active patterns, whatever is searched for.
  await page.goto("/patterns?view=making");
  await expectListed(page, "Bunny blanket", "Whale");
  await search.fill("bunny");
  await filter.click();
  await expectListed(page, "Bunny blanket");
  await expect(viewLink(page, "In the making")).toHaveText("In the making 2");
  await viewLink(page, "Ready to make").click();
  await expectListed(page, "Sleepy bunny");
  await expect(search).toHaveValue("bunny");
  await page.reload();
  await expectListed(page, "Sleepy bunny");

  // What's archived is shown by view as well.
  await archived.check();
  await filter.click();
  await expect(main(page)).toContainText("Nothing matches that.");
  await viewLink(page, "In the making").click();
  await expect(archived).toBeChecked();
  await expectListed(page, "Old bunny");

  // Clearing the filters stays in the view, and Back goes through them all.
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL("/patterns?view=making");
  await expectListed(page, "Bunny blanket", "Whale");
  await page.goBack();
  await expectListed(page, "Old bunny");
});
