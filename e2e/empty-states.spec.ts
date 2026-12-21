import { expect, test, type Page } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

async function newMaker(page: Page) {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
}

/**
 * The page shows the illustrated empty state with `title` and `hint`. Its
 * illustration is shown but never announced: the words carry the meaning.
 */
async function expectIllustrated(page: Page, title: string, hint: string) {
  const main = page.getByRole("main");
  await expect(main.getByText(title, { exact: true })).toBeVisible();
  await expect(main.getByText(hint, { exact: true })).toBeVisible();
  await expect(main.locator("img")).toBeVisible();
  await expect(main.getByRole("img")).toHaveCount(0);
}

/** The page shows `text` as the inline empty state: words, no picture. */
async function expectInline(page: Page, text: string) {
  const main = page.getByRole("main");
  await expect(main.getByText(text, { exact: true })).toBeVisible();
  await expect(main.locator("img")).toHaveCount(0);
}

test("a new maker's empty sections are illustrated", async ({ page }) => {
  await newMaker(page);

  await page.goto("/inventory");
  await expectIllustrated(
    page,
    "Nothing in the cupboard yet.",
    "Add your first skein, spool or scrap of fabric.",
  );

  await page.goto("/patterns");
  await expectIllustrated(
    page,
    "No patterns saved.",
    "Add one from a file, a link or your own notes.",
  );

  await page.goto("/projects");
  await expectIllustrated(
    page,
    "No projects underway.",
    "Pick a pattern and cast on, or start something new.",
  );
});

test("projects show the empty state until something is underway", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/projects/new");
  await page.getByLabel("Name").fill("Coasters");
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);

  // A project waiting on the wishlist isn't a work in progress.
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: "Coasters" })).toBeVisible();
  await expectIllustrated(
    page,
    "No projects underway.",
    "Pick a pattern and cast on, or start something new.",
  );
});

test("a search that finds nothing is illustrated", async ({ page }) => {
  await newMaker(page);
  const nothing = "Nothing matches that.";
  const hint = "Try a colour, a fibre or a pattern name.";

  await page.goto("/inventory?q=velvet");
  await expectIllustrated(page, nothing, hint);

  await page.goto("/patterns?q=velvet");
  await expectIllustrated(page, nothing, hint);
});

test("offers and finances say they're empty in a line", async ({ page }) => {
  await newMaker(page);

  await page.goto("/offers");
  await expectInline(
    page,
    "No offers yet. Add what you sell to start your catalogue.",
  );

  await page.goto("/finances/transactions");
  await expectInline(
    page,
    "Nothing recorded yet. Restocks from Inventory and the expenses and income you add show up here.",
  );
});
