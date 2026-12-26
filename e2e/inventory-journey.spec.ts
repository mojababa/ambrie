import { expect, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { figure } from "./support/figure";
import { openVariant } from "./support/inventory";

/**
 * The Inventory end to end, on a phone: two colours of a yarn go in, one is
 * found again, both are restocked in one save, and the yarn is corrected.
 */
test("maker stocks two colours of a yarn, finds one, restocks both and corrects the yarn", async ({
  page,
}) => {
  await newMaker(page);
  const main = page.getByRole("main");
  const card = (name: string) =>
    main.getByRole("listitem").filter({
      has: page.getByRole("link", { name, exact: true }),
    });
  const tuckedAway = page.getByText("Tucked away.");

  // A yarn in its first colour, with what's in the cupboard already.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Inventory" })
    .click();
  await expect(main.getByText("Nothing in the cupboard yet.")).toBeVisible();
  await main.getByRole("link", { name: "Add to inventory" }).click();
  await main.getByRole("radio", { name: "Yarn" }).check();
  await main.getByLabel("Material name").fill("Coton DK");
  await main.getByLabel("Variant name").fill("Mint");
  await main.getByLabel("Pick a colour").fill("#6fd3a0");
  await main.getByLabel("Fibre", { exact: true }).fill("Cotton");
  await main.getByLabel("Counted in").selectOption({ label: "Skeins" });
  await main.getByLabel("Grams per skein").fill("50");
  await main.getByLabel("Quantity (full skeins)").fill("2");
  await main.getByLabel("Part skein (grams)").fill("20");
  await main.getByRole("button", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory");
  await expect(tuckedAway).toBeVisible();
  await expect(card("Mint Coton DK")).toContainText("2 skeins + 20 g");

  // Its second colour starts from the first one's page.
  await openVariant(page, "Mint Coton DK");
  await main.getByRole("link", { name: "Add a variant" }).click();
  await expect(main.getByLabel("Material name")).toHaveValue("Coton DK");
  await main.getByLabel("Variant name").fill("Rose");
  await main.getByLabel("Pick a colour").fill("#f7a8c8");
  await main.getByLabel("Fibre", { exact: true }).fill("Wool");
  await main.getByRole("button", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory");
  await expect(main.getByRole("status")).toHaveText("2 variants");
  await expect(card("Rose Coton DK")).toContainText("None left");

  // Found by typing, then by ticking.
  const search = main.getByRole("searchbox", { name: "Search" });
  await search.fill("rose");
  await expect(main.getByRole("status")).toHaveText("1 variant");
  await expect(card("Rose Coton DK")).toBeVisible();
  await search.fill("");
  await expect(main.getByRole("status")).toHaveText("2 variants");
  await main.getByRole("button", { name: "Filter" }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters.getByRole("button", { name: "Yarn", exact: true }).click();
  await filters
    .getByRole("group", { name: "Fibre" })
    .getByRole("checkbox", { name: "Wool" })
    .check();
  await filters.getByRole("button", { name: "Show 1 variant" }).click();
  await expect(filters).toBeHidden();
  await expect(card("Rose Coton DK")).toBeVisible();
  await expect(card("Mint Coton DK")).toHaveCount(0);

  // Back from the shop with both, and the receipt for one.
  await main.getByRole("link", { name: "Restock" }).click();
  await main.getByRole("button", { name: "One more: Coton DK – Mint" }).click();
  const moreRose = main.getByRole("button", {
    name: "One more: Coton DK – Rose",
  });
  await moreRose.click();
  await moreRose.click();
  await main
    .getByLabel("Total price paid (RSD, optional): Coton DK – Rose")
    .fill("900");
  await expect(main.getByText("3 skeins to add")).toBeVisible();
  await main.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/inventory");
  await expect(tuckedAway).toBeVisible();
  await expect(card("Mint Coton DK")).toContainText("3 skeins + 20 g");
  await expect(card("Rose Coton DK")).toContainText("2 skeins");

  // The pen puts the yarn's name right, for both.
  await openVariant(page, "Rose Coton DK");
  await expect(figure(page, "On hand")).toHaveText("2 skeins");
  await expect(figure(page, "Average cost")).toHaveText(
    /RSD\s*450\.00 per skein/,
  );
  await main.getByRole("button", { name: "Edit material" }).click();
  const pen = page.getByRole("dialog", { name: "Edit material" });
  await expect(pen).toContainText("all 2 variants");
  await pen.getByLabel("Name").fill("Cotton DK");
  await pen.getByRole("button", { name: "Save", exact: true }).click();
  await expect(pen).toBeHidden();
  await expect(
    main.getByRole("heading", { level: 1, name: "Cotton DK - Rose" }),
  ).toBeVisible();
  await main
    .getByRole("navigation", { name: "Variants" })
    .getByRole("link", { name: "Mint" })
    .click();
  await expect(
    main.getByRole("heading", { level: 1, name: "Cotton DK - Mint" }),
  ).toBeVisible();
  await expect(figure(page, "On hand")).toHaveText("3 skeins + 20 g");
  await expect(figure(page, "Average cost")).toHaveText(
    "Known after your first restock with a price",
  );
});

test("moving by keyboard never leaves the focus behind the tab bar", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/inventory/items/new");
  const main = page.getByRole("main");
  const tabBar = (await page
    .getByRole("navigation", { name: "Main" })
    .boundingBox())!;

  await main.getByRole("link", { name: "Back to inventory" }).focus();
  const last = main.getByRole("link", { name: "Cancel" });
  let steps = 0;
  while (!(await last.evaluate((link) => link === document.activeElement))) {
    expect(++steps).toBeLessThan(40);
    await page.keyboard.press("Tab");
    const bottom = await page.evaluate(
      () => document.activeElement!.getBoundingClientRect().bottom,
    );
    expect(bottom).toBeLessThanOrEqual(tabBar.y);
  }
});
