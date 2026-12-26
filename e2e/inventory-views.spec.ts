import { expect, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";

// So that a test can hold back the page's scripts: the worker would serve
// them from its cache.
test.use({ serviceWorkers: "block" });

/** Adds a yarn, counted in skeins, in one colour. */
async function addYarn(
  page: Page,
  yarn: { name: string; fibre: string; color: string },
) {
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Yarn" }).click();
  await page.getByLabel("Name").fill(yarn.name);
  await page.getByLabel("Fibre").fill(yarn.fibre);
  await page.getByLabel("Pick a colour").fill(yarn.color);
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
}

const viewSwitch = (page: Page) => page.getByRole("group", { name: "View as" });
const viewButton = (page: Page, name: string) =>
  viewSwitch(page).getByRole("button", { name, exact: true });

/** Chooses `view`, again if the page's scripts weren't ready for it yet. */
async function chooseView(page: Page, view: string) {
  await expect(async () => {
    await viewButton(page, view).click();
    await expect(viewButton(page, view)).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 500 },
    );
  }).toPass();
}

/** The switch says that `view` is on, and no other. */
async function expectView(page: Page, view: "Cards" | "List" | "Swatches") {
  for (const name of ["Cards", "List", "Swatches"]) {
    await expect(viewButton(page, name)).toHaveAttribute(
      "aria-pressed",
      String(name === view),
    );
  }
}

/** The one list of variants shown, by its rows, cards or tiles. */
const shown = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.getByRole("link") });

test("maker switches between Cards, List and Swatches", async ({ page }) => {
  await newMaker(page);
  await addYarn(page, { name: "Snow", fibre: "Wool", color: "#ffffff" });
  await addYarn(page, { name: "Rust", fibre: "Cotton", color: "#b5532a" });
  await page.goto("/inventory");

  // Cards, until another is chosen. Each view shows every variant once.
  await expectView(page, "Cards");
  await expect(shown(page)).toHaveCount(2);

  await chooseView(page, "List");
  await expectView(page, "List");
  await expect(shown(page)).toHaveCount(2);
  const row = shown(page).filter({ hasText: "Snow" });
  await expect(row).toContainText("Wool");
  await expect(row).toContainText("0 skeins");
  await expect(row).toContainText("None left");

  // Two columns when there's room, one when there isn't.
  const columns = async () => {
    const boxes = await Promise.all(
      (await shown(page).all()).map((item) => item.boundingBox()),
    );
    return new Set(boxes.map((box) => box!.x)).size;
  };
  await page.setViewportSize({ width: 1720, height: 900 });
  await expect.poll(columns).toBe(2);
  // Side by side even then: the status isn't under the name.
  const nameBox = (await row.getByRole("link").boundingBox())!;
  const statusBox = (await row.getByText("None left").boundingBox())!;
  expect(statusBox.y).toBeLessThan(nameBox.y + nameBox.height);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(columns).toBe(1);
  await page.setViewportSize({ width: 1280, height: 720 });

  // Anywhere on a row opens the variant; Back is still in the same view.
  await row.click({ position: { x: 10, y: 10 } });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Snow");
  await page.goBack();
  await expectView(page, "List");

  // Switching keeps the search.
  await page.getByRole("searchbox", { name: "Search" }).fill("cotton");
  await expect(page).toHaveURL("/inventory?q=cotton");
  await expect(shown(page)).toHaveCount(1);
  await chooseView(page, "Swatches");
  await expectView(page, "Swatches");
  await expect(page).toHaveURL("/inventory?q=cotton");
  await expect(shown(page)).toHaveCount(1);
  await expect(shown(page)).toContainText("Rust");
  await expect(shown(page)).toContainText("0 skeins");
  // A square in its colour.
  const tile = shown(page).locator("[data-slot=swatch]");
  await expect(tile).toHaveCSS("background-color", "rgb(181, 83, 42)");
  const box = (await tile.boundingBox())!;
  expect(Math.abs(box.width - box.height)).toBeLessThan(1);
  await tile.click({ force: true });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rust");
});

test("the view is kept on the device, from the first frame", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page, { name: "Snow", fibre: "Wool", color: "#ffffff" });
  await page.goto("/inventory");
  await chooseView(page, "List");
  await expectView(page, "List");

  // Another tab follows.
  const other = await page.context().newPage();
  await other.goto("/inventory");
  await expectView(other, "List");
  await chooseView(other, "Swatches");
  await expectView(page, "Swatches");
  await other.close();

  // With none of the page's scripts loaded, only what's in the HTML decides.
  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.reload({ waitUntil: "commit" });
  await expect(shown(page)).toHaveCount(1);
  await expect(shown(page).locator("[data-slot=variant-picture]")).toHaveCount(
    0,
  );
  const tile = (await shown(page).locator("[data-slot=swatch]").boundingBox())!;
  expect(tile.width).toBeGreaterThan(100);
  await page.unroute("**/_next/static/**/*.js*");
  await page.reload();
  await expectView(page, "Swatches");
});

test("Swatches tags what's running low", async ({ page }) => {
  await newMaker(page);
  await addYarn(page, { name: "Snow", fibre: "Wool", color: "#ffffff" });
  await page.getByLabel("Alert when what's available drops to").fill("2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Running low")).toBeVisible();
  await page.goto("/inventory");
  for (const view of ["List", "Swatches"]) {
    await chooseView(page, view);
    await expect(shown(page).getByText("Running low")).toBeVisible();
  }
});
