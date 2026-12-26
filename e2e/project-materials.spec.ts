import { expect, test } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { figure } from "./support/figure";
import { newEmailAddress } from "./support/mailbox";

test("maker plans what a project uses and reserves it", async ({ page }) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);

  // A yarn counted in 50 g skeins, 3 of them on hand.
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Yarn" }).click();
  await page.getByLabel("Name").fill("Cotton DK");
  await page.getByLabel("Counted in").selectOption({ label: "Skeins" });
  await page.getByLabel("Grams per skein").fill("50");
  await page.getByLabel("Pick a colour").fill("#6fd3a0");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
  const item = page.url();
  await page.getByRole("button", { name: "Restock" }).click();
  const restock = page.getByRole("dialog");
  await restock.getByLabel(/Quantity/).fill("3");
  await restock.getByLabel(/Total price paid/).fill("900");
  await restock.getByRole("button", { name: "Save" }).click();
  await expect(figure(page, "On hand")).toHaveText("3 skeins");

  // A pattern asking for 200 g of yarn.
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Sleepy bunny");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await page.getByRole("link", { name: "Add requirements" }).click();
  const add = page.getByRole("region", { name: "Add a requirement" });
  await add.getByLabel("Name").fill("Colour A");
  await add.getByLabel("Kind of material").selectOption({ label: "Yarn" });
  await add.getByLabel("Quantity").fill("200");
  await add.getByLabel("Unit").selectOption({ label: "Grams" });
  await add.getByRole("button", { name: "Add a requirement" }).click();
  await expect(add.getByLabel("Name")).toHaveValue("");

  // Start a project from it and choose the yarn for Colour A: 200 g is 4
  // skeins of it.
  await page.goto("/projects/new");
  await page.getByLabel("Pattern").selectOption({ label: "Sleepy bunny" });
  await page.getByRole("button", { name: "Start project" }).click();
  // Setting it up goes on at its planned uses: Colour A has no material yet.
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}#materials$/);
  const project = page.url().replace(/#.*/, "");
  const materials = page.getByRole("region", { name: "Uses" });
  const colourA = materials
    .getByRole("listitem")
    .filter({ hasText: "Colour A" });
  await expect(colourA).toContainText("Not chosen yet");
  await colourA.getByRole("button", { name: "Choose" }).click();
  const choose = page.getByRole("dialog");
  await choose.getByLabel("Material").selectOption({ label: "Cotton DK" });
  await expect(choose.getByLabel("Quantity (skeins)")).toHaveValue("4");
  await choose.getByRole("button", { name: "Save" }).click();
  await expect(colourA).toContainText("Cotton DK · 4 skeins planned");
  await expect(colourA).toContainText("Available: 3 skeins");

  // Starting work reserves it, with a warning that 1 skein is missing.
  await page.getByLabel("Column").selectOption({ label: "In progress" });
  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText(
    "Cotton DK: short by 1 skein",
  );
  await expect(colourA).toContainText("Available: -1 skein · Short by 1 skein");

  // The inventory shows which project it is reserved for, and its page how much.
  await page.goto("/inventory");
  const card = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ hasText: "Cotton DK" });
  await expect(card.getByText("3 skeins", { exact: true })).toBeVisible();
  await expect(card.getByText("Reserved for Sleepy bunny")).toBeVisible();
  await page.goto(item);
  await expect(figure(page, "Reserved")).toHaveText("4 skeins");
  await expect(figure(page, "Available")).toHaveText("-1 skein");
  await page.getByRole("link", { name: "Sleepy bunny" }).click();
  await expect(page).toHaveURL(project);

  // Back to Planned releases it.
  await page.getByLabel("Column").selectOption({ label: "Planned" });
  await page.getByRole("button", { name: "Move" }).click();
  await expect(colourA).toContainText("Available: 3 skeins");
  await page.goto(item);
  await expect(page.getByText("Not reserved for any project.")).toBeVisible();
});
