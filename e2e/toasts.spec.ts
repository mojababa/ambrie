import { expect, test, type Page } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

async function newMaker(page: Page) {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
}

/** The toast saying `text`, announced politely. */
const toast = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

test("adding a pattern says it's tucked away, once", async ({ page }) => {
  await newMaker(page);
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Granny square");
  await page.getByRole("button", { name: "Add pattern" }).click();

  // Shown on the page the save redirects to, then gone on its own.
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await expect(toast(page, "Tucked away.")).toBeHidden({ timeout: 6_000 });

  // Never shown again when the page is shown again.
  await page.goBack();
  await expect(page).toHaveURL("/patterns/new");
  await page.goForward();
  await expect(
    page.getByRole("heading", { level: 1, name: "Granny square" }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await expect(toast(page, "Tucked away.")).toHaveCount(0);
});

test("saving and removing a material each say so, one toast at a time", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Buttons" }).click();
  await page.getByRole("main").getByLabel("Name").fill("Wooden buttons");
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page).toHaveURL(/\/inventory\/items\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await expect(toast(page, "Tucked away.")).toBeHidden({ timeout: 6_000 });

  // Saved where it is, without leaving the page.
  const details = page
    .getByRole("main")
    .locator("form", { has: page.getByLabel("Name", { exact: true }) });
  await details.getByLabel("Name", { exact: true }).fill("Oak buttons");
  await details.getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Tucked away.")).toBeVisible();

  // Removing it at once replaces that toast rather than piling up.
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/inventory");
  await expect(toast(page, "Removed.")).toBeVisible();
  await expect(page.locator('[data-slot="toast"]')).toHaveCount(1);
  await expect(toast(page, "Removed.")).toBeHidden({ timeout: 6_000 });
});

test("projects and offers say when they're saved and removed", async ({
  page,
}) => {
  await newMaker(page);
  const removing = async (path: RegExp) => {
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(path);
    await expect(toast(page, "Removed.")).toBeVisible();
  };

  await page.goto("/projects/new");
  await page.getByLabel("Name").fill("Coasters");
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await removing(/\/projects$/);

  await page.goto("/offers/new");
  await page.getByLabel("Name").fill("Sleepy bunny");
  await page.getByRole("button", { name: "Add offer" }).click();
  await expect(page).toHaveURL(/\/offers\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await removing(/\/offers$/);
});
