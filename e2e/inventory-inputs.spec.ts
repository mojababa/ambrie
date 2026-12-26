import { expect, type Page, test } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

// On a phone (see playwright.config.ts): a refused inventory form marks
// every wrong input where it was typed, and number inputs say they take
// numbers before anything is typed.

const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

async function signedUp(page: Page) {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
}

test("a refused material marks every wrong input, and takes them once fixed", async ({
  page,
}) => {
  await signedUp(page);
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Buttons" }).click();
  const main = page.getByRole("main");
  const name = main.getByLabel("Name");
  const grams = main.getByLabel("Grams per skein");
  const meters = main.getByLabel("Metres per skein");
  const size = main.getByLabel("Size in mm");
  const color = main.getByLabel("Colour", { exact: true });
  const picker = main.getByLabel("Pick a colour");

  // Number inputs show they take a number, in the user's own format.
  await expect(size).toHaveAttribute("placeholder", "3.5");
  await expect(size).toHaveAttribute("inputmode", "decimal");
  await expect(main.getByText("123", { exact: true })).toBeVisible();

  // No colour is picked for the maker.
  await expect(picker).toHaveAccessibleDescription("No colour picked yet");

  await name.fill("Wooden buttons");
  await grams.fill("fifty");
  await meters.fill("120");
  await size.fill("big");
  await color.fill("Oak");
  await page.getByRole("button", { name: "Add material" }).click();

  // Every wrong input is marked, each with its message under it, and focus
  // is on the first one to fix.
  await expect(picker).toHaveAttribute("aria-invalid", "true");
  await expect(picker).toHaveAccessibleDescription(
    /^Pick a colour so you can spot it at a glance\./,
  );
  await expect(picker).toBeFocused();
  await expect(grams).toHaveAttribute("aria-invalid", "true");
  await expect(grams).toHaveAccessibleDescription(
    /^Add the weight in grams, like 100\./,
  );
  await expect(size).toHaveAttribute("aria-invalid", "true");
  await expect(size).toHaveAccessibleDescription("Add a number, like 3.5.");
  for (const right of [name, meters, color]) {
    await expect(right).not.toHaveAttribute("aria-invalid");
  }
  // Nothing is reported for the whole form.
  await expect(main.getByRole("alert")).toHaveCount(0);
  // And every value is still there.
  await expect(name).toHaveValue("Wooden buttons");
  await expect(grams).toHaveValue("fifty");
  await expect(meters).toHaveValue("120");
  await expect(size).toHaveValue("big");
  await expect(color).toHaveValue("Oak");

  // Fixing two leaves just the other marked, and keeps the colour picked.
  await picker.fill("#8a5a3c");
  await grams.fill("50");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(size).toBeFocused();
  await expect(grams).not.toHaveAttribute("aria-invalid");
  await expect(picker).not.toHaveAttribute("aria-invalid");
  await expect(picker).toHaveValue("#8a5a3c");
  await expect(size).toHaveAttribute("aria-invalid", "true");

  await size.fill("12.5");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Wooden buttons" }),
  ).toBeVisible();

  // Its details have the colour, and a new variant starts without one, also
  // after another was added.
  await region(page, "Details").getByRole("button", { name: "Edit" }).click();
  const editing = page.getByRole("dialog", { name: "Edit variant" });
  await expect(editing.getByLabel("Pick a colour")).toHaveValue("#8a5a3c");
  await editing.getByRole("button", { name: "Cancel" }).click();
  await expect(editing).toBeHidden();
  const add = main.getByRole("button", { name: "Add a variant" });
  await add.click();
  const adding = page.getByRole("dialog", { name: "Add a variant" });
  const newColor = adding.getByLabel("Pick a colour");
  await expect(newColor).toHaveAccessibleDescription("No colour picked yet");
  await adding.getByLabel("Variant name").fill("Pale");
  await newColor.fill("#ffffff");
  await expect(newColor).toHaveAccessibleDescription("");
  await adding.getByRole("button", { name: "Add a variant" }).click();
  await expect(adding).toBeHidden();
  await expect(main.getByRole("link", { name: "Pale" })).toBeVisible();
  await add.click();
  await expect(newColor).toHaveAccessibleDescription("No colour picked yet");
});

test.describe("while the page's scripts are on their way", () => {
  // The service worker would answer for them from its cache.
  test.use({ serviceWorkers: "block" });

  test("a colour picked before the page is interactive is kept", async ({
    page,
  }) => {
    await signedUp(page);
    await page.goto("/inventory/items/new");
    await page.getByRole("link", { name: "Buttons" }).click();
    await expect(page).toHaveURL(/category=/);

    let arrive = () => {};
    const picked = new Promise<void>((resolve) => (arrive = resolve));
    await page.route("**/_next/static/**/*.js*", async (route) => {
      await picked;
      await route.continue();
    });
    await page.reload({ waitUntil: "commit" });
    const picker = page.getByRole("main").getByLabel("Pick a colour");
    await picker.fill("#8a5a3c");
    await expect(picker).toHaveAccessibleDescription("No colour picked yet");
    arrive();

    await expect(picker).toHaveAccessibleDescription("");
    await expect(picker).toHaveValue("#8a5a3c");
  });
});

test("in Serbian, number inputs show and take a decimal comma", async ({
  page,
}) => {
  await signedUp(page);
  await page.goto("/settings");
  await page.getByLabel("Language").selectOption("Srpski");
  await expect(
    page.getByRole("heading", { level: 1, name: "Podešavanja" }),
  ).toBeVisible();

  // Categories keep the names they were made with: in English here.
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Buttons" }).click();
  const main = page.getByRole("main");
  const size = main.getByLabel("Size in mm");
  await expect(size).toHaveAttribute("placeholder", "3,5");
  await expect(main.getByLabel("Metara po klupku")).toHaveAttribute(
    "placeholder",
    "137,5",
  );

  await main.getByLabel("Naziv").fill("Drvena dugmad");
  await main.getByLabel("Izaberi boju").fill("#8a5a3c");
  await size.fill("veliko");
  await page.getByRole("button", { name: "Dodaj materijal" }).click();
  await expect(size).toHaveAttribute("aria-invalid", "true");
  await expect(size).toHaveAccessibleDescription("Unesi broj, npr. 3,5.");

  await size.fill("2,5");
  await page.getByRole("button", { name: "Dodaj materijal" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
  // Read as 2.5: shown the Serbian way, and edited from what was saved.
  const details = region(page, "Detalji");
  await expect(details).toContainText("2,5");
  await details.getByRole("button", { name: "Izmeni" }).click();
  await expect(page.getByRole("dialog").getByLabel("Size in mm")).toHaveValue(
    "2.5",
  );
});

test("a refused category marks the rows to fix, as they move", async ({
  page,
}) => {
  await signedUp(page);
  await page.goto("/inventory/categories/new");
  await page.getByLabel("Name", { exact: true }).fill("Beads");
  const names = page.getByRole("textbox", { name: "Field name" });
  await names.nth(0).fill("Colour");
  await page.getByRole("button", { name: "Add a field" }).click();
  await names.nth(1).fill("Size");
  await page.getByRole("button", { name: "Add a field" }).click();
  await names.nth(2).fill("colour");

  await page.getByRole("button", { name: "Add category" }).click();

  // Both rows with the name are marked: either may be renamed.
  for (const row of [0, 2]) {
    await expect(names.nth(row)).toHaveAttribute("aria-invalid", "true");
    await expect(names.nth(row)).toHaveAccessibleDescription(
      "Give this field another name, as two can't share one.",
    );
  }
  await expect(names.nth(1)).not.toHaveAttribute("aria-invalid");
  await expect(names.nth(0)).toBeFocused();

  // A mark stays with its row when the row moves.
  await page.getByRole("button", { name: "Move up" }).nth(2).click();
  await expect(names.nth(1)).toHaveValue("colour");
  await expect(names.nth(1)).toHaveAttribute("aria-invalid", "true");
  await expect(names.nth(2)).not.toHaveAttribute("aria-invalid");

  await names.nth(1).fill("Finish");
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page).toHaveURL(/\/inventory\/categories$/);
});
