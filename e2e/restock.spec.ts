import { expect, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { addToInventory, openVariant } from "./support/inventory";

const main = (page: Page) => page.getByRole("main");
const quantity = (page: Page, variant: string) =>
  main(page).getByRole("textbox", {
    name: new RegExp(`^Quantity \\(\\w+\\): ${variant}$`),
  });
const price = (page: Page, variant: string) =>
  main(page).getByLabel(`Total price paid (RSD, optional): ${variant}`, {
    exact: true,
  });
const button = (page: Page, name: string) =>
  main(page).getByRole("button", { name, exact: true });
const summary = (page: Page) =>
  main(page)
    .getByRole("status")
    .filter({ hasText: /to add|added yet/ });

/** Yarn in Mint and Rose, stuffing by the gram, and an alert on Rose. */
async function stash(page: Page) {
  await newMaker(page);
  await addToInventory(page, {
    name: "Cotton DK",
    variantName: "Mint",
    unit: "Skeins",
    fields: { Fibre: "Cotton" },
  });
  await addToInventory(page, {
    name: "Cotton DK",
    variantName: "Rose",
    color: "#f7a8c8",
    fields: { Fibre: "Wool" },
  });
  await addToInventory(page, {
    category: "Stuffing",
    name: "Soft fill",
    unit: "Grams",
  });
}

/** Has Rose alert at 1 skein or less. */
async function alertOnRose(page: Page) {
  await openVariant(page, "Rose Cotton DK");
  const alert = main(page).getByLabel("Alert when what's available drops to");
  await alert.fill("1");
  await alert.press("Enter");
  await expect(main(page).getByText("Running low").first()).toBeVisible();
}

test("maker counts in everything they bought in one save", async ({ page }) => {
  await stash(page);
  await main(page).getByRole("link", { name: "Restock" }).click();
  await expect(page).toHaveURL("/inventory/restock");
  await expect(summary(page)).toHaveText("Nothing added yet");
  await expect(main(page).getByLabel("Date bought")).toHaveValue(
    await page.evaluate(() => new Date().toLocaleDateString("en-CA")),
  );

  // Counting with taps, never below 0. Only a row with an amount asks what
  // it cost.
  await expect(price(page, "Cotton DK – Mint")).toHaveCount(0);
  await button(page, "One fewer: Cotton DK – Mint").press("Enter");
  await expect(quantity(page, "Cotton DK – Mint")).toHaveValue("");
  for (let tap = 0; tap < 3; tap++) {
    await button(page, "One more: Cotton DK – Mint").click();
  }
  await button(page, "One fewer: Cotton DK – Mint").click();
  await expect(quantity(page, "Cotton DK – Mint")).toHaveValue("2");
  await price(page, "Cotton DK – Mint").fill("900");
  await expect(button(page, "One more: Soft fill")).toHaveCount(0);
  await quantity(page, "Soft fill").fill("500");
  await expect(summary(page)).toHaveText(
    "2 skeins and 1 other material to add",
  );

  // Searching keeps and counts what's out of sight.
  await main(page).getByRole("searchbox").fill("wool");
  await expect(quantity(page, "Cotton DK – Mint")).toBeHidden();
  await expect(quantity(page, "Soft fill")).toBeHidden();
  await quantity(page, "Cotton DK – Rose").fill("1.5");
  await expect(summary(page)).toHaveText(
    "3.5 skeins and 1 other material to add",
  );
  await main(page).getByRole("searchbox").fill("linen");
  await expect(main(page).getByText("Nothing matches that.")).toBeVisible();

  await main(page).getByLabel("Date bought").fill("2026-11-02");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/inventory");
  await expect(page.getByText("Tucked away.")).toBeVisible();
  await expect(main(page).getByRole("listitem").first()).toContainText(
    "2 skeins",
  );

  // It starts afresh, also on the way back to it.
  await main(page).getByRole("link", { name: "Restock" }).click();
  await expect(summary(page)).toHaveText("Nothing added yet");
  await expect(main(page).getByRole("searchbox")).toHaveValue("");
  await expect(quantity(page, "Cotton DK – Mint")).toHaveValue("");
  await expect(main(page).getByText("On hand: 2 skeins")).toBeVisible();

  await page.goto("/inventory");
  await openVariant(page, "Mint Cotton DK");
  await expect(
    main(page).getByRole("region", { name: "Stock history" }),
  ).toContainText(/\+2 skeins · RSD\s*900\.00.*Nov 2, 2026/);
  await page.goto("/inventory");
  await openVariant(page, "Rose Cotton DK");
  await expect(
    main(page).getByRole("region", { name: "Stock history" }),
  ).toContainText(/\+1\.5 skeins · No price.*Nov 2, 2026/);
});

test("a refused restock marks what's wrong and keeps the rest", async ({
  page,
  context,
}) => {
  await stash(page);
  await page.goto("/inventory/restock");
  await button(page, "Save").click();
  await expect(main(page).getByRole("alert")).toHaveText(
    "Add how much you bought of something first.",
  );

  await quantity(page, "Cotton DK – Mint").fill("a few");
  await quantity(page, "Cotton DK – Rose").fill("2");
  await price(page, "Cotton DK – Rose").fill("cheap");
  await quantity(page, "Soft fill").fill("500");
  await main(page).getByLabel("Date bought").fill("2026-11-02");

  // Archived in another tab meanwhile.
  const other = await context.newPage();
  other.on("dialog", (dialog) => dialog.accept());
  await other.goto("/inventory");
  await openVariant(other, "Soft fill");
  await main(other).getByRole("button", { name: "Archive" }).click();
  await expect(
    main(other).getByRole("button", { name: "Restore" }),
  ).toBeVisible();
  await other.close();

  // What's wrong shows, though the search leaves it out.
  await main(page).getByRole("searchbox").fill("nothing like it");
  await expect(quantity(page, "Cotton DK – Mint")).toBeHidden();
  await button(page, "Save").click();
  await expect(quantity(page, "Soft fill")).toBeFocused();
  await expect(quantity(page, "Cotton DK – Mint")).toHaveAccessibleDescription(
    /^Add an amount above 0/,
  );
  await expect(quantity(page, "Cotton DK – Mint")).toHaveValue("a few");
  await expect(price(page, "Cotton DK – Rose")).toHaveAccessibleDescription(
    /^Add the price as a plain number/,
  );
  await expect(price(page, "Cotton DK – Rose")).toHaveValue("cheap");
  await expect(quantity(page, "Cotton DK – Rose")).toHaveValue("2");
  await expect(quantity(page, "Soft fill")).toHaveAccessibleDescription(
    /^This is no longer in your inventory/,
  );
  await expect(quantity(page, "Soft fill")).toHaveValue("500");
  await expect(main(page).getByLabel("Date bought")).toHaveValue("2026-11-02");

  await quantity(page, "Cotton DK – Mint").fill("3");
  await price(page, "Cotton DK – Rose").fill("");
  await quantity(page, "Soft fill").fill("");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/inventory");
  await expect(main(page).getByRole("listitem").first()).toContainText(
    "3 skeins",
  );
});

test("the page can list only what's running low, and cancel changes nothing", async ({
  page,
}) => {
  await stash(page);
  await alertOnRose(page);
  await page.goto("/inventory/restock?low=1");
  await expect(quantity(page, "Cotton DK – Rose")).toBeVisible();
  await expect(quantity(page, "Cotton DK – Mint")).toBeHidden();
  await expect(main(page).getByText("Running low")).toBeVisible();

  // By keyboard: more, then everything, with the amount kept.
  await button(page, "One more: Cotton DK – Rose").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await button(page, "Show everything").press("Enter");
  await expect(quantity(page, "Cotton DK – Mint")).toBeVisible();
  await expect(quantity(page, "Cotton DK – Rose")).toHaveValue("2");
  await expect(summary(page)).toHaveText("2 skeins to add");

  await main(page).getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL("/inventory");
  await expect(main(page).getByText("None left").first()).toBeVisible();

  // Going back finds nothing typed, and only what's running low again.
  await page.goBack();
  await expect(summary(page)).toHaveText("Nothing added yet");
  await expect(quantity(page, "Cotton DK – Mint")).toBeHidden();
  await expect(quantity(page, "Cotton DK – Rose")).toHaveValue("");

  await main(page)
    .getByRole("link", { name: "Add it to your inventory" })
    .click();
  await expect(page).toHaveURL("/inventory/items/new");
});

test("a wide screen lists what to restock in two columns", async ({ page }) => {
  await stash(page);
  await page.setViewportSize({ width: 2200, height: 1200 });
  await page.goto("/inventory/restock");
  const row = (variant: string) =>
    main(page).getByRole("listitem").filter({ hasText: variant });
  await expect(row("Rose")).toBeVisible();
  expect((await main(page).boundingBox())!.width).toBe(1600);
  const mint = (await row("Mint").boundingBox())!;
  const rose = (await row("Rose").boundingBox())!;
  expect(rose.y).toBe(mint.y);
  expect(rose.x).not.toBe(mint.x);
});
