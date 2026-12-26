import { expect, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { addToInventory } from "./support/inventory";

test("on a phone, what will be added stays in view above the tab bar", async ({
  page,
}) => {
  await newMaker(page);
  for (const name of ["Aran", "Baby wool", "Chunky", "Cotton DK"]) {
    await addToInventory(page, { name, unit: "Skeins" });
  }
  await page.goto("/inventory/restock");
  const main = page.getByRole("main");
  await main
    .getByRole("button", { name: "One more: Aran", exact: true })
    .click();

  const tabBar = (await page
    .getByRole("navigation", { name: "Main" })
    .boundingBox())!;
  const save = main.getByRole("button", { name: "Save", exact: true });
  await expect(main.getByText("1 skein to add")).toBeInViewport();
  await expect(save).toBeInViewport();
  const box = (await save.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(tabBar.y);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // An amount typed further down isn't left behind the bar.
  const last = main.getByRole("textbox", { name: /^Quantity .*: Cotton DK$/ });
  await last.focus();
  await last.fill("2.5");
  const lastBox = (await last.boundingBox())!;
  expect(lastBox.y + lastBox.height).toBeLessThan(box.y);
  await save.click();
  await expect(page).toHaveURL("/inventory");
});
