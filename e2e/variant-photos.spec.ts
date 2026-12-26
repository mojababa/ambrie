import { expect, type Locator, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { pdfFile, pngFile } from "./support/files";
import { addToInventory, openVariant } from "./support/inventory";

const main = (page: Page) => page.getByRole("main");
const photos = (within: Page | Locator, name: string) =>
  within.getByRole("img", { name, exact: true });

/** Whether the image has loaded (a stored one is served through a redirect). */
async function expectLoaded(image: Locator) {
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBeGreaterThan(0);
}

test("maker adds a yarn with a photo, and a failed upload loses nothing", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/inventory/items/new");
  const form = main(page);
  const preview = form.getByRole("complementary", { name: "How it will look" });
  await form.getByRole("radio", { name: "Yarn", exact: true }).check();
  await form.getByLabel("Material name").fill("Cotton DK");
  await form.getByLabel("Variant name").fill("Mint");
  await form.getByLabel("Pick a colour").fill("#6fd3a0");

  // Not a photo: said at once, and not taken.
  await form.getByLabel("Add a photo").setInputFiles(pdfFile("Label.pdf", "x"));
  await expect(form.getByLabel("Add a photo")).toHaveAccessibleDescription(
    /Choose a JPEG, PNG, WebP or GIF photo\./,
  );
  await expect(form.getByRole("img")).toHaveCount(0);

  await form
    .getByLabel("Add a photo")
    .setInputFiles(pngFile("Mint.png", [111, 211, 160]));
  const previewed = photos(preview, "Photo of Cotton DK – Mint");
  await expectLoaded(previewed);

  // The connection drops as it uploads: nothing is saved, or lost.
  const storage = "**/api/local-files/**";
  await page.route(storage, (route) => route.abort());
  await form.getByRole("button", { name: "Add to inventory" }).click();
  await expect(form.getByLabel("Change photo")).toBeFocused();
  await expect(form.getByLabel("Change photo")).toHaveAccessibleDescription(
    /That didn't upload, so check your connection and try again\./,
  );
  await expect(form.getByLabel("Material name")).toHaveValue("Cotton DK");
  await expectLoaded(previewed);
  await page.unroute(storage);

  // Refused for something else, it's sent again without uploading it twice.
  let uploads = 0;
  page.on("request", (request) => {
    if (request.method() === "PUT") uploads += 1;
  });
  await form.getByLabel("Material name").fill("");
  await form.getByRole("button", { name: "Add to inventory" }).click();
  await expect(form.getByLabel("Material name")).toBeFocused();
  await expectLoaded(photos(preview, "Photo of Your material – Mint"));
  await form.getByLabel("Material name").fill("Cotton DK");
  await form.getByRole("button", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory");
  expect(uploads).toBe(1);

  // On its card, with the colour still in the other views, and in Restock.
  await expectLoaded(photos(main(page), "Photo of Cotton DK – Mint"));
  await page.getByRole("button", { name: "Swatches" }).click();
  await expect(photos(main(page), "Photo of Cotton DK – Mint")).toBeHidden();
  await expect(
    main(page).locator('[data-slot="swatch"]:visible').first(),
  ).toHaveCSS("background-color", "rgb(111, 211, 160)");
  await page.getByRole("button", { name: "Cards" }).click();
  await main(page).getByRole("link", { name: "Restock" }).first().click();
  await expect(page).toHaveURL("/inventory/restock");
  await expectLoaded(photos(main(page), "Photo of Cotton DK – Mint"));

  // The next one added, reached within the app, starts without a photo.
  await main(page).getByRole("link", { name: "Back to inventory" }).click();
  await main(page).getByRole("link", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory/items/new");
  await expect(form.getByLabel("Material name")).toHaveValue("");
  await expect(form.getByLabel("Add a photo")).toBeVisible();
  await expect(main(page).getByRole("img")).toHaveCount(0);
});

test("maker adds, replaces and removes the photo on the variant's page", async ({
  page,
}) => {
  await newMaker(page);
  await addToInventory(page, {
    name: "Cotton DK",
    variantName: "Mint",
    color: "#6fd3a0",
  });
  await openVariant(page, "Mint Cotton DK");
  const large = photos(main(page), "Photo of Cotton DK – Mint");
  const dialog = page.getByRole("dialog");
  const edit = async () => {
    await main(page).getByRole("button", { name: "Edit", exact: true }).click();
    await expect(dialog).toBeVisible();
  };
  const save = async () => {
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();
  };
  const status = async (src: string) =>
    (await page.request.get(src, { maxRedirects: 0 })).status();

  await edit();
  await dialog
    .getByLabel("Add a photo")
    .setInputFiles(pngFile("First.png", [111, 211, 160]));
  await expectLoaded(photos(dialog, "First.png"));
  await save();
  await expectLoaded(large);
  const first = (await large.getAttribute("src"))!;
  expect(await status(first)).toBe(302);
  // The colour stays in the row of dots.
  await expect(
    main(page)
      .getByRole("navigation", { name: "Variants" })
      .locator('[data-slot="swatch"]'),
  ).toHaveCSS("background-color", "rgb(111, 211, 160)");

  // Given up on, a change to it is forgotten.
  await edit();
  await dialog.getByRole("button", { name: "Remove photo" }).click();
  await expect(dialog.getByLabel("Add a photo")).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(large).toHaveAttribute("src", first);

  await edit();
  await dialog
    .getByLabel("Change photo")
    .setInputFiles(pngFile("Second.png", [120, 150, 230]));
  await save();
  await expect(large).not.toHaveAttribute("src", first);
  await expectLoaded(large);
  const second = (await large.getAttribute("src"))!;
  expect(await status(first)).toBe(404);

  await edit();
  await dialog.getByRole("button", { name: "Remove photo" }).click();
  await save();
  await expect(large).toHaveCount(0);
  expect(await status(second)).toBe(404);
});
