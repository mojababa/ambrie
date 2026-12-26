import { expect, type Page } from "@playwright/test";

/** What a test adds to the inventory, by what the form calls it. */
export type Added = {
  category?: string;
  name: string;
  variantName?: string;
  /** For the only variant of a material that has none for it yet. */
  existingVariantName?: string;
  color?: string;
  /** By the field's name. */
  fields?: Record<string, string>;
  unit?: string;
  gramsPerSkein?: string;
  /** What it runs low at. */
  alert?: string;
};

/**
 * Adds to the inventory through its (English) form, a yarn unless another
 * category is given, which leads back to the inventory.
 */
export async function addToInventory(page: Page, added: Added) {
  await page.goto("/inventory/items/new");
  const main = page.getByRole("main");
  await main
    .getByRole("radio", { name: added.category ?? "Yarn", exact: true })
    .check();
  await main.getByLabel("Material name").fill(added.name);
  if (added.variantName) {
    await main
      .getByLabel("Variant name", { exact: true })
      .fill(added.variantName);
  }
  if (added.existingVariantName) {
    await main
      .getByLabel("Name for the variant you have")
      .fill(added.existingVariantName);
  }
  await main.getByLabel("Pick a colour").fill(added.color ?? "#6fd3a0");
  for (const [field, value] of Object.entries(added.fields ?? {})) {
    await main.getByLabel(field, { exact: true }).fill(value);
  }
  if (added.unit) {
    await main.getByLabel("Counted in").selectOption({ label: added.unit });
  }
  if (added.gramsPerSkein) {
    await main.getByLabel("Grams per skein").fill(added.gramsPerSkein);
  }
  if (added.alert) {
    await main
      .getByLabel("Alert when what's available drops to")
      .fill(added.alert);
  }
  await main.getByRole("button", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory");
}

/** Opens the page of the variant the inventory lists as `name`. */
export async function openVariant(page: Page, name: string) {
  const link = page.getByRole("main").getByRole("link", { name, exact: true });
  // Coming back within the app, the list shows twice as it's replaced.
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);
}
