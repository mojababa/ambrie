import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";

/** The toast saying `text`, announced politely. */
const toast = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

/** No toast shows: given the time one would take to appear, it doesn't. */
async function expectNoToast(page: Page) {
  await page.waitForTimeout(500);
  await expect(page.locator('[data-slot="toast"]')).toHaveCount(0);
}

test("adding a pattern says it's tucked away, once", async ({ page }) => {
  await newMaker(page);
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Granny square");
  await page.getByRole("button", { name: "Add pattern" }).click();

  // Shown on the page the save redirects to, then gone on its own.
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await expect(toast(page, "Tucked away.")).toBeHidden({ timeout: 6_000 });

  const pattern = page.getByRole("heading", {
    level: 1,
    name: "Granny square",
  });

  // Never shown again when the page is shown again: going back and forth,
  await page.goBack();
  await expect(page).toHaveURL("/patterns/new");
  await page.goForward();
  await expect(pattern).toBeVisible();
  await expectNoToast(page);

  // or following links back to it, kept from before.
  await page.locator("aside").getByRole("link", { name: "Patterns" }).click();
  await expect(page).toHaveURL("/patterns");
  await page.getByRole("link", { name: "Granny square" }).click();
  await expect(pattern).toBeVisible();
  await expectNoToast(page);
});

test("saving and removing a material each say so, one toast at a time", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Buttons" }).click();
  await page.getByRole("main").getByLabel("Name").fill("Wooden buttons");
  await page.getByLabel("Pick a colour").fill("#6fd3a0");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await expect(toast(page, "Tucked away.")).toBeHidden({ timeout: 6_000 });

  // Saved where it is, without leaving the page.
  const variantUrl = page.url();
  await page.getByRole("button", { name: "Edit material" }).click();
  const material = page.getByRole("dialog", { name: "Edit material" });
  await material.getByLabel("Name", { exact: true }).fill("Oak buttons");
  await material.getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Oak buttons" }),
  ).toBeVisible();
  await expect(page).toHaveURL(variantUrl);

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

test("toasts show where a browser can't watch cookies change", async ({
  page,
}) => {
  await page.addInitScript(() => {
    delete (window as { cookieStore?: unknown }).cookieStore;
  });
  await newMaker(page);
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Buttons" }).click();
  await page.getByRole("main").getByLabel("Name").fill("Wooden buttons");
  await page.getByLabel("Pick a colour").fill("#6fd3a0");
  await page.getByRole("button", { name: "Add material" }).click();

  // On arrival after the redirect,
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
  await expect(toast(page, "Tucked away.")).toBeVisible();
  await expect(toast(page, "Tucked away.")).toBeHidden({ timeout: 6_000 });

  // and as a save without one comes back.
  await page.getByRole("button", { name: "Edit material" }).click();
  await page
    .getByRole("dialog", { name: "Edit material" })
    .getByRole("button", { name: "Save" })
    .click();
  await expect(toast(page, "Tucked away.")).toBeVisible();
});
