import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";

const finishedToast = (page: Page) =>
  page
    .getByRole("status")
    .filter({ hasText: "Finished. Well done, that one's yours now." });
const confetti = (page: Page) => page.locator('[data-slot="confetti"]');
const illustration = (page: Page) =>
  page.locator('[data-slot="finished-illustration"]');

/** Starts the project `name` and moves it to In progress. */
async function projectInProgress(page: Page, name: string) {
  await page.goto("/projects/new");
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  await page.getByLabel("Column").selectOption({ label: "In progress" });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await expect(page.getByLabel("Column")).toHaveValue("in_progress");
}

/** Moves the project on its page to Finished, confirming what it used. */
async function finish(page: Page, name: string) {
  await page.getByLabel("Column").selectOption({ label: "Finished" });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: `Finish ${name}` });
  await dialog.getByRole("button", { name: "Mark finished" }).click();
  await expect(dialog).toBeHidden();
}

test("finishing a project plays the finished moment once, and nothing else does", async ({
  page,
}) => {
  await newMaker(page);
  await projectInProgress(page, "Coasters");

  // Moving it anywhere but Finished is no celebration.
  await page.waitForTimeout(500);
  await expect(finishedToast(page)).toHaveCount(0);
  await expect(confetti(page)).toHaveCount(0);

  await finish(page, "Coasters");
  await expect(finishedToast(page)).toBeVisible();
  await expect(confetti(page)).toBeVisible();
  await expect(illustration(page)).toBeHidden();
  await expect(finishedToast(page)).toBeHidden({ timeout: 6_000 });
  await expect(confetti(page)).toHaveCount(0);

  // Shown again, the page doesn't celebrate again.
  await page.reload();
  await expect(page.getByLabel("Column")).toHaveValue("done");
  await page.waitForTimeout(500);
  await expect(confetti(page)).toHaveCount(0);
});

test("with reduced motion, the finished illustration shows instead of confetti", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await newMaker(page);
  await projectInProgress(page, "Scarf");

  await finish(page, "Scarf");
  await expect(finishedToast(page)).toBeVisible();
  await expect(illustration(page)).toBeVisible();
  await expect(confetti(page)).toBeHidden();
});
