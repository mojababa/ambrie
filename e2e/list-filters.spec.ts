import { expect, type Page, test } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

async function addItem(
  page: Page,
  item: { category: string; name: string; color: string },
) {
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: item.category }).click();
  await page.getByLabel("Name").fill(item.name);
  await page.getByLabel("Colour", { exact: true }).fill(item.color);
  await page.getByLabel("Pick a colour").fill("#6fd3a0");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
}

test("maker narrows the inventory by chips and search together", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
  await addItem(page, { category: "Yarn", name: "Cotton DK", color: "Mint" });
  await addItem(page, { category: "Buttons", name: "Oak round", color: "Oak" });

  await page.goto("/inventory");
  const yarn = page.getByRole("link", { name: "Cotton DK" });
  const buttons = page.getByRole("link", { name: "Oak round" });
  const search = page.getByRole("searchbox", { name: "Search" });
  const chip = (group: string, name: string) =>
    page
      .getByRole("group", { name: group })
      .getByRole("button", { name, exact: true });
  const pressed = (group: string, name: string) =>
    expect(chip(group, name)).toHaveAttribute("aria-pressed", "true");

  // Everything is listed to start with.
  await pressed("Category", "All");
  await expect(yarn).toBeVisible();
  await expect(buttons).toBeVisible();

  // Choosing a category applies at once, and takes the place of "All".
  // Focus stays on it, for whoever chooses by keyboard.
  await chip("Category", "Yarn").focus();
  await page.keyboard.press("Enter");
  await expect(buttons).toBeHidden();
  await expect(yarn).toBeVisible();
  await pressed("Category", "Yarn");
  await expect(chip("Category", "All")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(chip("Category", "Yarn")).toBeFocused();

  // Its fields narrow further, next to the category chosen.
  await chip("Colour", "Mint").click();
  await expect(page).toHaveURL(/=Mint/);
  await pressed("Colour", "Mint");
  await pressed("Category", "Yarn");
  await expect(yarn).toBeVisible();

  // What was typed in the search goes along with the next chip.
  await search.fill("oak");
  await chip("Category", "All").click();
  await expect(buttons).toBeVisible();
  await expect(yarn).toBeHidden();
  await expect(search).toHaveValue("oak");

  // The filters follow the URL: back, then cleared.
  await page.goBack();
  await pressed("Category", "Yarn");
  await expect(yarn).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(buttons).toBeVisible();
  await pressed("Category", "All");
  await expect(search).toHaveValue("");

  // A filter by what isn't offered doesn't pass for "All".
  await page.goto(`/inventory?category=${crypto.randomUUID()}`);
  await expect(chip("Category", "All")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await chip("Category", "All").click();
  await pressed("Category", "All");
  await expect(yarn).toBeVisible();
});
