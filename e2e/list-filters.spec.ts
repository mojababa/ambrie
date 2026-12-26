import { expect, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";

async function addItem(
  page: Page,
  item: { category: string; name: string; color: string },
) {
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: item.category }).click();
  await page.getByLabel("Name").fill(item.name);
  await page.getByLabel("Colour", { exact: true }).fill(item.color);
  await page.getByLabel("Pick a colour").fill("#6fd3a0");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
}

/** A maker with two yarns, in Mint and Rust, and a button in Oak. */
async function makerWithStash(page: Page) {
  await newMaker(page);
  await addItem(page, { category: "Yarn", name: "Cotton DK", color: "Mint" });
  await addItem(page, { category: "Yarn", name: "Soft merino", color: "Rust" });
  await addItem(page, { category: "Buttons", name: "Round", color: "Oak" });
}

/** The inventory lists just the materials with these names, and says so. */
async function expectListed(page: Page, ...names: string[]) {
  const main = page.getByRole("main");
  for (const name of ["Cotton DK", "Soft merino", "Round"]) {
    await expect(main.getByRole("link", { name })).toHaveCount(
      names.includes(name) ? 1 : 0,
    );
  }
  await expect(main.getByRole("status")).toHaveText(
    names.length === 1 ? "1 variant" : `${names.length} variants`,
  );
}

const search = (page: Page) => page.getByRole("searchbox", { name: "Search" });
const filterButton = (page: Page) =>
  page.getByRole("button", { name: /^Filter\b/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "Filters" });
const category = (page: Page, name: string) =>
  panel(page)
    .getByRole("group", { name: "Category" })
    .getByRole("button", { name, exact: true });
const value = (page: Page, name: string) =>
  panel(page)
    .getByRole("group", { name: "Colour" })
    .getByRole("checkbox", { name });
const activeFilters = (page: Page) =>
  page.getByRole("list", { name: "Filters that are on" });

test("the inventory follows the search as it's typed", async ({ page }) => {
  await makerWithStash(page);
  await page.goto("/inventory/categories");
  await page.getByRole("link", { name: "Back to inventory" }).click();
  await expectListed(page, "Cotton DK", "Soft merino", "Round");

  // By name, without sending anything, then by a field's value.
  await search(page).pressSequentially("COTT", { delay: 50 });
  await expectListed(page, "Cotton DK");
  await expect(page).toHaveURL("/inventory?q=COTT");
  await search(page).fill("");
  await expectListed(page, "Cotton DK", "Soft merino", "Round");
  // Slow enough to be followed by the letter, which mustn't lose any, nor
  // the space between two words.
  await search(page).pressSequentially("soft m", { delay: 400 });
  await expect(search(page)).toHaveValue("soft m");
  await expectListed(page, "Soft merino");
  await search(page).fill("rust");
  await expect(page).toHaveURL("/inventory?q=rust");
  await expectListed(page, "Soft merino");

  // It's kept on a reload, and on coming back from a variant.
  await page.reload();
  await expect(search(page)).toHaveValue("rust");
  await expectListed(page, "Soft merino");
  await page.getByRole("link", { name: "Soft merino" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\//);
  await page.goBack();
  await expect(search(page)).toHaveValue("rust");
  await expectListed(page, "Soft merino");

  // Typing left no steps behind: Back leaves the inventory.
  await page.goBack();
  await expect(page).toHaveURL("/inventory/categories");

  // A search that finds nothing offers a way out.
  await page.goto("/inventory?q=velvet");
  await expect(page.getByText("Nothing matches that.")).toBeVisible();
  await expectListed(page);
  await page.getByRole("button", { name: "Clear search" }).click();
  await expectListed(page, "Cotton DK", "Soft merino", "Round");
  await expect(search(page)).toHaveValue("");
  await expect(filterButton(page)).toBeFocused();
});

test("maker narrows the inventory from the Filter panel", async ({ page }) => {
  await makerWithStash(page);
  await page.goto("/inventory");
  await expectListed(page, "Cotton DK", "Soft merino", "Round");
  await expect(activeFilters(page)).toHaveCount(0);

  // By keyboard: a category applies at once, and focus stays on it.
  await filterButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(category(page, "All")).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page).getByRole("group")).toHaveCount(1);
  await category(page, "Yarn").focus();
  await page.keyboard.press("Enter");
  await expectListed(page, "Cotton DK", "Soft merino");
  await expect(category(page, "Yarn")).toHaveAttribute("aria-pressed", "true");
  await expect(category(page, "All")).toHaveAttribute("aria-pressed", "false");
  await expect(category(page, "Yarn")).toBeFocused();

  // However tall it grows, it stays under the button.
  await page.setViewportSize({ width: 1280, height: 500 });
  await expect(async () => {
    const button = (await filterButton(page).boundingBox())!;
    const box = (await panel(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(button.y + button.height);
    expect(box.y + box.height).toBeLessThanOrEqual(500);
  }).toPass();
  await page.setViewportSize({ width: 1280, height: 720 });

  // Its fields in use are offered with counts; any value ticked matches.
  await expect(panel(page).getByRole("group")).toHaveCount(2);
  await value(page, "Mint 1 variant").focus();
  await page.keyboard.press("Space");
  await expectListed(page, "Cotton DK");
  await value(page, "Rust 1 variant").check();
  await expectListed(page, "Cotton DK", "Soft merino");
  await expect(value(page, "Mint")).toBeChecked();

  // What's ticked can be unticked, even where nothing has it.
  await panel(page).getByLabel("Archived only").check();
  await expect(value(page, "Mint 0 variants")).toBeChecked();
  await panel(page).getByLabel("Archived only").uncheck();
  await expectListed(page, "Cotton DK", "Soft merino");

  // Closing gives focus back to the button, which counts the filters.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(filterButton(page)).toBeFocused();
  await expect(filterButton(page)).toHaveAccessibleName("Filter 3 filters on");

  // They're chips to take off one by one, and are kept on a reload.
  await page.reload();
  await expect(activeFilters(page).getByRole("listitem")).toHaveText([
    "Yarn",
    "Colour: Mint",
    "Colour: Rust",
  ]);
  await page
    .getByRole("button", { name: "Remove filter: Colour: Mint" })
    .click();
  await expectListed(page, "Soft merino");
  await page.goBack();
  await expectListed(page, "Cotton DK", "Soft merino");
  await expect(activeFilters(page).getByRole("listitem")).toHaveCount(3);

  // Another category drops the values of the one before it.
  await filterButton(page).click();
  await category(page, "Buttons").click();
  await expectListed(page, "Round");
  await expect(activeFilters(page).getByRole("listitem")).toHaveText([
    "Buttons",
  ]);

  // Filters and search go together, until they match nothing.
  await page.keyboard.press("Escape");
  await search(page).fill("cotton");
  await expect(page.getByText("Nothing matches that.")).toBeVisible();
  await expect(activeFilters(page)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Clear search and filters" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await expectListed(page, "Cotton DK");
  await expect(search(page)).toHaveValue("cotton");
  await expect(activeFilters(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(
    0,
  );

  // A filter by what isn't there doesn't pass for "All".
  await page.goto(`/inventory?category=${crypto.randomUUID()}`);
  await expect(page.getByText("Nothing matches that.")).toBeVisible();
  await expect(activeFilters(page)).toHaveText("Deleted category");
  await page.getByRole("button", { name: "Clear filters" }).last().click();
  await expectListed(page, "Cotton DK", "Soft merino", "Round");
});

test("on a phone, the filters are a sheet that reaches what's archived", async ({
  page,
}) => {
  await makerWithStash(page);
  await page.goto("/inventory/categories");
  await page.getByRole("link", { name: "Buttons" }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Restore", exact: true }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/inventory");
  await expectListed(page, "Cotton DK", "Soft merino");
  await filterButton(page).click();
  const sheet = panel(page);
  // Against the bottom of the screen, across it, once it has slid in.
  await expect(async () => {
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBe(0);
    expect(box.width).toBe(390);
    expect(Math.round(box.y + box.height)).toBe(800);
  }).toPass();

  // An archived category is offered among what's archived only.
  await expect(category(page, "Buttons")).toHaveCount(0);
  await sheet.getByLabel("Archived only").check();
  await category(page, "Buttons").click();
  await expect(value(page, "Oak 1 variant")).toBeVisible();
  await sheet.getByRole("button", { name: "Show 1 variant" }).click();
  await expect(sheet).toBeHidden();
  await expect(filterButton(page)).toBeFocused();
  await expectListed(page, "Round");

  // It goes when the rest of the inventory comes back.
  await page
    .getByRole("button", { name: "Remove filter: Archived only" })
    .click();
  await expectListed(page, "Cotton DK", "Soft merino");
  await expect(activeFilters(page)).toHaveCount(0);
});
