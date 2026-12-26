import { expect, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { addToInventory } from "./support/inventory";

const main = (page: Page) => page.getByRole("main");
const banner = (page: Page, text: string | RegExp) =>
  main(page).getByRole("status").filter({ hasText: text });
const button = (page: Page, name: string) =>
  main(page).getByRole("button", { name, exact: true });

/** The inventory lists just the variants with these names. */
async function expectListed(page: Page, ...names: string[]) {
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(names);
}

test("the banner leads to what's running low, and goes once it's restocked", async ({
  page,
}) => {
  await newMaker(page);
  await addToInventory(page, { name: "Snow" });
  await addToInventory(page, { category: "Buttons", name: "Round" });
  await expectListed(page, "Round", "Snow");
  await expect(banner(page, "running low")).toHaveCount(0);
  await addToInventory(page, { name: "Moss", alert: "1" });
  await expect(banner(page, "Moss is running low.")).toBeVisible();

  // It's there whatever is shown, and shows what it names all the same.
  await page.goto("/inventory?q=snow");
  await expectListed(page, "Snow");
  await expect(banner(page, "Moss is running low.")).toBeVisible();
  await button(page, "Show it").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/inventory?low=1");
  await expectListed(page, "Moss");
  await expect(button(page, "Remove filter: Running low")).toBeVisible();

  await expect(button(page, "Show everything")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/inventory");
  await expectListed(page, "Moss", "Round", "Snow");
  await expect(button(page, "Show it")).toBeFocused();

  await banner(page, "Moss").getByRole("link", { name: "Restock" }).click();
  await expect(page).toHaveURL("/inventory/restock?low=1");
  const quantity = (name: string) =>
    main(page).getByRole("textbox", {
      name: new RegExp(`^Quantity \\(\\w+\\): ${name}$`),
    });
  await expect(quantity("Snow")).toBeHidden();
  await quantity("Moss").fill("5");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/inventory");
  await expectListed(page, "Moss", "Round", "Snow");
  await expect(banner(page, "running low")).toHaveCount(0);
});

test("the banner names three and counts the rest, in both languages", async ({
  page,
}) => {
  await newMaker(page);
  for (const [name, variantName] of [
    ["Cotton DK", "Mint"],
    ["Cotton DK", "Rose"],
    ["Merino", "Mint"],
    ["Velvet", "Rust"],
    ["Wool", "Oak"],
  ]) {
    await addToInventory(page, { name, variantName, alert: "1" });
  }
  await expect(
    banner(
      page,
      "Cotton DK – Mint, Rose, Merino – Mint, and 2 more are running low.",
    ),
  ).toBeVisible();
  await expect(button(page, "Show them")).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel("Language").selectOption("Srpski");
  await expect(
    page.getByRole("heading", { level: 1, name: "Podešavanja" }),
  ).toBeVisible();

  // On a phone, in the dark theme.
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/inventory");
  const serbian = banner(
    page,
    "Pri kraju su Cotton DK – Mint, Rose, Merino – Mint i još 2.",
  );
  await expect(serbian).toHaveCSS("background-color", "rgb(58, 50, 28)");
  for (const action of [
    serbian.getByRole("button", { name: "Prikaži samo to" }),
    serbian.getByRole("link", { name: "Dopuni" }),
  ]) {
    await expect(action).toBeInViewport({ ratio: 1 });
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
