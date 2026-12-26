import { expect, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { figure } from "./support/figure";
import { addToInventory, openVariant } from "./support/inventory";

const main = (page: Page) => page.getByRole("main");
const field = (page: Page, name: string | RegExp) =>
  main(page).getByLabel(name, { exact: true });
const preview = (page: Page) =>
  main(page).getByRole("complementary", { name: "How it will look" });
const submit = (page: Page) =>
  main(page).getByRole("button", { name: "Add to inventory" });

test("maker adds what they have in one form, seeing its card first", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/inventory");
  await main(page).getByRole("link", { name: "Add to inventory" }).click();
  await expect(preview(page)).toContainText("Your material");

  // By keyboard, in the order of the form: only the chosen category's
  // fields are there.
  await main(page).getByRole("radio").first().focus();
  await page.keyboard.press("Space");
  const yarn = main(page).getByRole("radio", { name: "Yarn" });
  await yarn.check();
  await expect(field(page, "Fibre")).toBeVisible();
  await expect(field(page, "Size in mm")).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(field(page, "Material name")).toBeFocused();
  await page.keyboard.type("Cotton DK");
  await page.keyboard.press("Tab");
  await expect(field(page, "Variant name")).toBeFocused();
  await page.keyboard.type("Mint");
  await page.keyboard.press("Tab");
  await expect(field(page, "Pick a colour")).toBeFocused();
  await field(page, "Pick a colour").fill("#6fd3a0");
  await field(page, "Fibre").fill("Cotton");

  // What's typed for another category's fields waits for it to come back.
  await main(page).getByRole("radio", { name: "Buttons" }).check();
  await expect(field(page, "Fibre")).toHaveCount(0);
  await yarn.check();
  await expect(field(page, "Fibre")).toHaveValue("Cotton");

  await expect(field(page, "Part skein (grams)")).toHaveCount(0);
  await field(page, "Quantity (skeins)").fill("2");
  // What a skein weighs is what grams of a part one are counted by.
  await field(page, "Grams per skein").fill("50");
  await expect(field(page, "Quantity (full skeins)")).toHaveValue("2");
  await field(page, "Part skein (grams)").fill("25");
  await field(page, /^Total price paid/).fill("900");
  await field(page, "Alert when what's available drops to").fill("3");
  for (const shown of [
    "Mint",
    "Cotton DK",
    "Yarn",
    "Cotton",
    "2 skeins + 25 g",
    "125 g",
    "Running low",
  ]) {
    await expect(preview(page)).toContainText(shown);
  }
  await submit(page).click();

  // Back in the inventory, with the card as it was shown, and the alert.
  await expect(page).toHaveURL("/inventory");
  await expect(page.getByText("Tucked away.")).toBeVisible();
  await expect(main(page).getByRole("listitem").first()).toContainText(
    "2 skeins + 25 g",
  );
  await expect(
    page.getByRole("link", { name: "1 unread notification" }).first(),
  ).toBeVisible();

  // The form starts afresh for the next one, reached within the app.
  await main(page).getByRole("link", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory/items/new");
  await expect(field(page, "Material name")).toHaveValue("");
  await expect(field(page, "Pick a colour")).toHaveAccessibleDescription(
    "No colour picked yet",
  );
  await expect(main(page).getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(preview(page)).toContainText("Your material");
  await main(page).getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL("/inventory");

  await openVariant(page, "Mint Cotton DK");
  await expect(figure(page, "On hand")).toContainText("2 skeins + 25 g");
  await expect(
    main(page).getByRole("region", { name: "Stock history" }),
  ).toContainText("Purchase +2 skeins + 25 g");
});

test("a material the maker has gets another variant", async ({ page }) => {
  await newMaker(page);
  await addToInventory(page, {
    name: "Cotton DK",
    unit: "Skeins",
    gramsPerSkein: "50",
  });
  await main(page).getByRole("link", { name: "Add to inventory" }).click();
  await field(page, "Counted in").selectOption({ label: "Pieces" });
  await field(page, "Material name").fill("cotton dk");

  // Only once the category is chosen is it known which one is meant.
  await expect(field(page, "Counted in")).toBeEnabled();
  await main(page).getByRole("radio", { name: "Yarn" }).check();
  await expect(field(page, "Material name")).toHaveAccessibleDescription(
    "You already have this one, so this adds a variant to it.",
  );
  await expect(field(page, "Counted in")).toBeDisabled();
  await expect(field(page, "Counted in")).toHaveValue("skein");
  await expect(field(page, "Grams per skein")).toBeDisabled();
  await expect(field(page, "Grams per skein")).toHaveValue("50");
  await expect(preview(page)).toContainText("Cotton DK");

  // Another name gives back what was chosen for it.
  await field(page, "Material name").fill("cotton dk 2");
  await expect(field(page, "Counted in")).toBeEnabled();
  await expect(field(page, "Counted in")).toHaveValue("piece");
  await field(page, "Material name").fill("cotton dk");

  // With two variants, each needs a name: the one there too.
  await field(page, "Pick a colour").fill("#f7a8c8");
  await submit(page).click();
  const unnamed =
    "Give this variant a name so you can tell it from the others.";
  await expect(field(page, "Variant name")).toBeFocused();
  await expect(field(page, "Variant name")).toHaveAccessibleDescription(
    unnamed,
  );
  const existing = field(page, "Name for the variant you have");
  await expect(existing).toHaveAccessibleDescription(new RegExp(`^${unnamed}`));
  await field(page, "Variant name").fill("Rose");
  await existing.fill("rose");
  await expect(main(page).getByRole("status")).toHaveText(
    "Both have the same name. Change one to tell them apart.",
  );
  await existing.fill("Mint");
  await expect(main(page).getByRole("status")).toHaveCount(0);
  await submit(page).click();
  await expect(page).toHaveURL("/inventory");
  for (const name of ["Mint Cotton DK", "Rose Cotton DK"]) {
    await expect(
      main(page).getByRole("link", { name, exact: true }),
    ).toBeVisible();
  }

  // From its page: the same name again leads to the variant that has it, but
  // is the maker's to give.
  await openVariant(page, "Rose Cotton DK");
  const roseUrl = page.url();
  await main(page).getByRole("link", { name: "Add a variant" }).click();
  await expect(field(page, "Material name")).toHaveValue("Cotton DK");
  await expect(main(page).getByRole("radio", { name: "Yarn" })).toBeChecked();
  await expect(existing).toHaveCount(0);
  await field(page, "Variant name").fill(" rose");
  const warning = main(page).getByRole("status");
  await expect(warning).toContainText(
    "Cotton DK already has a variant named Rose.",
  );
  await expect(
    warning.getByRole("link", { name: "restock it instead" }),
  ).toHaveAttribute("href", new URL(roseUrl).pathname);
  await field(page, "Pick a colour").fill("#f7a8c8");
  await submit(page).click();
  await expect(page).toHaveURL("/inventory");
  await expect(main(page)).toContainText("3 variants");
});

test("what's typed is kept when the material was archived meanwhile", async ({
  page,
}) => {
  await newMaker(page);
  await addToInventory(page, { name: "Cotton DK", variantName: "Mint" });
  await openVariant(page, "Mint Cotton DK");
  const variantUrl = page.url();
  await main(page).getByRole("link", { name: "Add a variant" }).click();
  await field(page, "Variant name").fill("Rose");
  await field(page, "Pick a colour").fill("#f7a8c8");

  const other = await page.context().newPage();
  other.on("dialog", (dialog) => dialog.accept());
  await other.goto(variantUrl);
  await main(other)
    .getByRole("button", { name: "Archive", exact: true })
    .click();
  await expect(main(other)).toContainText("This material is archived.");
  await other.close();

  await submit(page).click();
  await expect(main(page).getByRole("alert")).toHaveText(
    "This material is archived, so restore it before you add variants.",
  );
  await expect(field(page, "Material name")).toHaveValue("Cotton DK");
  await expect(field(page, "Variant name")).toHaveValue("Rose");
  await expect(field(page, "Pick a colour")).toHaveValue("#f7a8c8");
});

test("the preview is beside the form, and above it on a phone", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/inventory/items/new");
  const box = async (locator: ReturnType<typeof main>) =>
    (await locator.boundingBox())!;
  const what = main(page).getByRole("region", { name: "What is it" });

  await page.setViewportSize({ width: 1280, height: 900 });
  expect((await box(preview(page))).x).toBeGreaterThan(
    (await box(what)).x + (await box(what)).width,
  );
  await page.setViewportSize({ width: 390, height: 800 });
  expect((await box(preview(page))).y).toBeLessThan((await box(what)).y);
  // Nothing is wider than the phone.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("without a category, there is one to add first", async ({ page }) => {
  await newMaker(page);
  await page.goto("/inventory/categories");
  // The starter ones, put away one by one.
  const categories = main(page).getByRole("listitem").getByRole("link");
  await expect(categories.first()).toBeVisible();
  const links = await categories.evaluateAll((all) =>
    all
      .map((link) => link.getAttribute("href")!)
      .filter((href) => /categories\/[0-9a-f-]{36}$/.test(href)),
  );
  expect(new Set(links).size).toBeGreaterThan(0);
  for (const href of new Set(links)) {
    await page.goto(href);
    await main(page).getByRole("button", { name: "Archive" }).click();
    await expect(
      main(page).getByRole("button", { name: "Restore" }),
    ).toBeVisible();
  }

  await page.goto("/inventory/items/new");
  await expect(main(page)).toContainText("Add a category first");
  await expect(submit(page)).toHaveCount(0);
  await main(page).getByRole("link", { name: "New category" }).click();
  await expect(page).toHaveURL("/inventory/categories/new");
});
