import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";
import { activeFilters, filterButton, panel, search } from "./support/filters";
import { markTested, newPattern, viewLink } from "./support/patterns";

// The pattern list's search and Filter panel. How the panel itself behaves
// is tested on the Inventory, in list-filters.spec.ts.

const main = (page: Page) => page.getByRole("main");

/** The list shows just these patterns, and says how many. */
async function expectListed(page: Page, ...names: string[]) {
  await expect(
    main(page).getByRole("listitem").getByRole("heading"),
  ).toHaveText(names);
  await expect(main(page).getByRole("status")).toHaveText(
    names.length === 1 ? "1 pattern" : `${names.length} patterns`,
  );
}

const choice = (page: Page, group: "Difficulty" | "Contains", name: string) =>
  panel(page).getByRole("group", { name: group }).getByRole("checkbox", {
    name,
  });

async function setDifficulty(page: Page, difficulty: string) {
  await page.getByRole("button", { name: "Edit details" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit details" });
  await dialog.getByLabel("Difficulty").selectOption({ label: difficulty });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

async function addLink(page: Page, url: string) {
  await page.getByLabel("Web address").fill(url);
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save links" }).click();
  await saved;
}

/**
 * A maker with an easy bunny in Ready to make, and in the making a bunny
 * blanket for beginners with a link, and an easy whale.
 */
async function makerWithPatterns(page: Page) {
  await newMaker(page);
  await newPattern(page, "Sleepy bunny");
  await setDifficulty(page, "Easy");
  await markTested(page);
  await newPattern(page, "Bunny blanket");
  await setDifficulty(page, "Beginner");
  await addLink(page, "https://example.com/blanket");
  await newPattern(page, "Whale");
  await setDifficulty(page, "Easy");
}

test("maker searches and filters patterns, in both views", async ({ page }) => {
  await makerWithPatterns(page);
  await page.goto("/patterns?view=making");
  await expectListed(page, "Bunny blanket", "Whale");

  // The panel offers what this view's patterns have, with counts. Ticks in
  // one group widen the list, and another group narrows it.
  await filterButton(page).click();
  await expect(panel(page).getByRole("checkbox")).toHaveCount(4);
  await choice(page, "Difficulty", "Beginner 1 pattern").check();
  await expectListed(page, "Bunny blanket");
  await choice(page, "Difficulty", "Easy 1 pattern").check();
  await expectListed(page, "Bunny blanket", "Whale");
  await choice(page, "Contains", "Links 1 pattern").check();
  await expectListed(page, "Bunny blanket");
  await page.keyboard.press("Escape");
  await expect(filterButton(page)).toHaveAccessibleName("Filter 3 filters on");
  await expect(activeFilters(page).getByRole("listitem")).toHaveText([
    "Difficulty: Beginner",
    "Difficulty: Easy",
    "Contains: Links",
  ]);

  // Chips come off one by one.
  await page
    .getByRole("button", { name: "Remove filter: Contains: Links" })
    .click();
  await expectListed(page, "Bunny blanket", "Whale");
  await page
    .getByRole("button", { name: "Remove filter: Difficulty: Beginner" })
    .click();
  await expectListed(page, "Whale");

  // The other view keeps the search, even just typed, and the filters. The
  // numbers on the buttons follow neither.
  await search(page).fill("BUNNY");
  await viewLink(page, "Ready to make").click();
  await expectListed(page, "Sleepy bunny");
  await expect(page).toHaveURL("/patterns?q=BUNNY&difficulty=easy");
  await expect(search(page)).toHaveValue("BUNNY");
  await expect(viewLink(page, "Ready to make")).toHaveText("Ready to make 1");
  await expect(viewLink(page, "In the making")).toHaveText("In the making 2");
  await page.reload();
  await expectListed(page, "Sleepy bunny");
  await expect(search(page)).toHaveValue("BUNNY");

  // What's ticked stays on offer where no pattern has it.
  await viewLink(page, "In the making").click();
  await expect(main(page)).toContainText("Nothing matches that.");
  await expectListed(page);
  await filterButton(page).click();
  await panel(page).getByLabel("Archived only").check();
  await expect(choice(page, "Difficulty", "Easy 0 patterns")).toBeChecked();
  await expect(choice(page, "Difficulty", "Beginner")).toHaveCount(0);
  // Unticked, it goes.
  await choice(page, "Difficulty", "Easy 0 patterns").click();
  await expect(choice(page, "Difficulty", "Easy")).toHaveCount(0);
  await expect(page).toHaveURL("/patterns?view=making&q=BUNNY&archived=1");
  await page.keyboard.press("Escape");

  // Clearing stays in the view, and Back undoes it.
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page).toHaveURL("/patterns?view=making");
  await expectListed(page, "Bunny blanket", "Whale");
  await page.goBack();
  await expect(search(page)).toHaveValue("BUNNY");
  await expect(activeFilters(page)).toHaveText("Archived only");
});

test("links saved with the old filters still work", async ({ page }) => {
  await newMaker(page);
  await newPattern(page, "Bunny blanket");
  await addLink(page, "https://example.com/blanket");
  await newPattern(page, "Plain bunny");
  await newPattern(page, "Old bunny");
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByText("This pattern is archived.")).toBeVisible();

  await page.goto("/patterns?view=making&q=bunny&content=link");
  await expectListed(page, "Bunny blanket");
  await expect(activeFilters(page)).toHaveText("Contains: Links");
  // As the old form left it: every input, also the blank ones.
  await page.goto("/patterns?q=&content=&archived=1");
  await expect(main(page)).toContainText("Nothing matches that.");
  // Switching views keeps to what is archived.
  await viewLink(page, "In the making").click();
  await expect(activeFilters(page)).toHaveText("Archived only");
  await expectListed(page, "Old bunny");
});

test("on a phone, patterns are searched, filtered and switched too", async ({
  page,
}) => {
  await makerWithPatterns(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/patterns");
  await expectListed(page, "Sleepy bunny");
  await viewLink(page, "In the making").click();
  await expectListed(page, "Bunny blanket", "Whale");

  await filterButton(page).click();
  await choice(page, "Difficulty", "Easy 1 pattern").check();
  await panel(page).getByRole("button", { name: "Show 1 pattern" }).click();
  await expect(panel(page)).toBeHidden();
  await expect(filterButton(page)).toBeFocused();
  await expectListed(page, "Whale");

  await search(page).pressSequentially("bunny", { delay: 50 });
  await expect(main(page)).toContainText("Nothing matches that.");
  await viewLink(page, "Ready to make").click();
  await expectListed(page, "Sleepy bunny");
  await page
    .getByRole("button", { name: "Remove filter: Difficulty: Easy" })
    .click();
  await expect(activeFilters(page)).toHaveCount(0);
  await viewLink(page, "In the making").click();
  await expectListed(page, "Bunny blanket");
});
