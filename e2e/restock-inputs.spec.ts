import { expect, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { addToInventory } from "./support/inventory";

test("on a phone, what will be added stays in view above the tab bar", async ({
  page,
}) => {
  await newMaker(page);
  const main = page.getByRole("main");
  const save = main.getByRole("button", { name: "Save", exact: true });
  /** How far Save ends above the tab bar. */
  const clearance = async () => {
    const tabBar = (await page
      .getByRole("navigation", { name: "Main" })
      .boundingBox())!;
    const { y, height } = (await save.boundingBox())!;
    return tabBar.y - (y + height);
  };

  // Also when the list is too short to scroll.
  await addToInventory(page, { name: "Aran", unit: "Skeins" });
  await page.goto("/inventory/restock");
  await expect(save).toBeInViewport();
  expect(await clearance()).toBeGreaterThan(0);
  expect(await clearance()).toBeLessThan(48);

  for (const name of ["Baby wool", "Chunky", "Cotton DK"]) {
    await addToInventory(page, { name, unit: "Skeins" });
  }
  await page.goto("/inventory/restock");
  await main
    .getByRole("button", { name: "One more: Aran", exact: true })
    .click();

  await expect(main.getByText("1 skein to add")).toBeInViewport();
  await expect(save).toBeInViewport();
  expect(await clearance()).toBeGreaterThan(0);
  expect(await clearance()).toBeLessThan(48);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // An amount typed further down isn't left behind the bar.
  const last = main.getByRole("textbox", { name: /^Quantity .*: Cotton DK$/ });
  await last.focus();
  await last.fill("2.5");
  const box = (await save.boundingBox())!;
  const lastBox = (await last.boundingBox())!;
  expect(lastBox.y + lastBox.height).toBeLessThan(box.y);
  await save.click();
  await expect(page).toHaveURL("/inventory");
});
