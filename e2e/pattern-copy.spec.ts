import { expect, test, type Page, type Route } from "@playwright/test";

import { pngFile } from "./support/files";
import {
  backToPattern,
  editUrl,
  startPattern,
  viewLink,
} from "./support/patterns";

// Making a copy of a pattern from its page.

const main = (page: Page) => page.getByRole("main");

const copyButton = (page: Page) =>
  main(page).getByRole("button", { name: "Make a copy" });

/** Waits for the edit page of the copy of Sleepy bunny. */
async function expectCopyOpen(page: Page) {
  await expect(page).toHaveURL(editUrl);
  await expect(
    main(page).getByRole("heading", { level: 1, name: "Sleepy bunny (copy)" }),
  ).toBeVisible();
}

/** Checks how many patterns, none tested, the list has. */
async function expectPatterns(page: Page, count: number) {
  await page.goto("/patterns?view=making");
  await expect(viewLink(page, "In the making")).toContainText(String(count));
}

test("a copy opens on its edit page, and pressing the button twice makes only one", async ({
  page,
}) => {
  await startPattern(page);
  await page
    .getByLabel("Add PDFs or pictures")
    .setInputFiles([pngFile("Front.png", [230, 120, 150])]);
  const file = page.getByRole("group", { name: "Front.png: actions" });
  await expect(file).toBeVisible();
  await backToPattern(page);
  await expect(copyButton(page)).toBeVisible();
  const original = page.url();

  await copyButton(page).dblclick();
  await expectCopyOpen(page);
  await expect(file).toBeVisible();
  await expectPatterns(page, 2);

  // Back on the original's page, another can be made.
  await page.goto(original);
  await copyButton(page).click();
  await expectCopyOpen(page);
  await page.goBack();
  await expect(page).toHaveURL(original);
  await copyButton(page).click();
  await expectCopyOpen(page);
  await expectPatterns(page, 4);
});

test("pressing it twice before the page is interactive makes only one copy", async ({
  page,
}) => {
  await startPattern(page);
  await backToPattern(page);
  await expect(copyButton(page)).toBeVisible();

  let interactive = () => {};
  const held = new Promise<void>((resolve) => (interactive = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await copyButton(page).dblclick();
  interactive();

  await expectCopyOpen(page);
  await expectPatterns(page, 2);
});

test("a copy that fails says so, and can be tried again", async ({ page }) => {
  await startPattern(page);
  await backToPattern(page);

  const offline = (route: Route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback();
  await page.route("**/patterns/*", offline);
  await copyButton(page).click();
  await expect(main(page)).toContainText("That didn't copy, so try again");

  await page.unroute("**/patterns/*", offline);
  await copyButton(page).click();
  await expectCopyOpen(page);
  await expectPatterns(page, 2);
});
