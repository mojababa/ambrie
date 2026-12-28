import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";
import {
  markTested,
  newPattern,
  startPattern,
  testedButton,
  viewLink,
} from "./support/patterns";

// The pattern list's two views, and Tested, which decides between them.

const main = (page: Page) => page.getByRole("main");

/** The list shows just these patterns. */
const expectListed = (page: Page, ...names: string[]) =>
  expect(main(page).getByRole("listitem").getByRole("link")).toHaveText(names);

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

  // When it can't be saved, it says so and is off again.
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
