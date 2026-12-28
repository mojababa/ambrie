import { expect, test } from "@playwright/test";

import { newMaker, signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

// On a phone (see playwright.config.ts): a refused pattern marks every wrong
// input where it was typed, a link by its row, and its hours say what they
// take before anything is typed.

test("a refused pattern marks every wrong input, and saves once fixed", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
  await page.goto("/patterns/new");
  const main = page.getByRole("main");
  const name = main.getByLabel("Name");
  const hours = main.getByLabel("Estimated hours to make");
  const addresses = main.getByRole("textbox", { name: "Web address" });
  const labels = main.getByRole("textbox", { name: "Label (optional)" });

  // The hours show what they are in and an example number.
  await expect(main.getByText("h", { exact: true })).toBeVisible();
  await expect(hours).toHaveAttribute("placeholder", "6.5");
  await expect(hours).toHaveAttribute("inputmode", "decimal");

  await name.fill("Sleepy bunny");
  await hours.fill("six");
  await addresses.first().fill("example.com/bunny");
  await labels.first().fill("Notes");
  await main.getByRole("button", { name: "Add link" }).click();
  await labels.nth(1).fill("Video");
  await page.getByRole("button", { name: "Add pattern" }).click();

  // Both wrong inputs are marked, each with its message under it, and
  // focus is on the first one to fix.
  await expect(hours).toHaveAttribute("aria-invalid", "true");
  await expect(hours).toHaveAccessibleDescription(
    /^Add the hours as a number above 0, like 6\.5 or 0\.25, or leave it blank\./,
  );
  await expect(addresses.nth(1)).toHaveAttribute("aria-invalid", "true");
  await expect(addresses.nth(1)).toHaveAccessibleDescription(
    "Add the link's web address, or remove this link.",
  );
  await expect(hours).toBeFocused();
  for (const right of [name, addresses.first()]) {
    await expect(right).not.toHaveAttribute("aria-invalid");
  }
  // Nothing is reported for the whole form.
  await expect(main.getByRole("alert")).toHaveCount(0);
  // And every value is still there.
  await expect(name).toHaveValue("Sleepy bunny");
  await expect(hours).toHaveValue("six");
  await expect(addresses.first()).toHaveValue("example.com/bunny");
  await expect(labels.first()).toHaveValue("Notes");
  await expect(labels.nth(1)).toHaveValue("Video");

  await hours.fill("6.5");
  await addresses.nth(1).fill("youtu.be/dQw4w9WgXcQ");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Sleepy bunny" }),
  ).toBeVisible();
});

test("a pattern's details, links and notes each save on their own, where they are", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Sleepy bunny");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page).toHaveURL(/\/edit$/);
  const editUrl = page.url();
  const main = page.getByRole("main");
  const tuckedAway = page
    .getByRole("status")
    .filter({ hasText: "Tucked away." });
  const notes = main.getByRole("textbox", { name: "Notes" });
  const addresses = main.getByRole("textbox", { name: "Web address" });
  const labels = main.getByRole("textbox", { name: "Label (optional)" });

  // Links typed, one of them wrong, and notes: neither saved yet.
  await addresses.fill("example.com/bunny");
  await labels.fill("Written notes");
  await main.getByRole("button", { name: "Add link" }).click();
  await labels.nth(1).fill("Video");
  await notes.fill("Floppy ears.");

  // The details, refused: every wrong input says how to fix it.
  await main.getByRole("button", { name: "Edit details" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit details" });
  const name = dialog.getByLabel("Name");
  const hours = dialog.getByLabel("Estimated hours to make");
  // Past the browser's own check: only the server refuses it.
  await name.fill(" ");
  await dialog.getByLabel("Difficulty").selectOption({ label: "Easy" });
  await hours.fill("six");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(name).toHaveAccessibleDescription(
    "Give it a name so you can find it later.",
  );
  await expect(hours).toHaveAccessibleDescription(
    /^Add the hours as a number above 0, like 6\.5 or 0\.25, or leave it blank\./,
  );
  await expect(name).toBeFocused();
  await expect(hours).toHaveValue("six");
  await expect(dialog.getByLabel("Difficulty")).toHaveValue("easy");

  // Fixed, they are saved, and what isn't saved yet stays as typed.
  await name.fill("Wide-awake bunny");
  await hours.fill("6.5");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(tuckedAway).toBeVisible();
  await expect(
    main.getByRole("heading", { level: 1, name: "Wide-awake bunny" }),
  ).toBeVisible();
  await expect(main.getByText("Easy · 6.5 hours")).toBeVisible();
  await expect(notes).toHaveValue("Floppy ears.");
  await expect(labels.nth(1)).toHaveValue("Video");
  await expect(tuckedAway).toBeHidden({ timeout: 6_000 });

  // So does saving the notes.
  await main.getByRole("button", { name: "Save notes" }).click();
  await expect(tuckedAway).toBeVisible();
  await expect(notes).toHaveValue("Floppy ears.");
  await expect(addresses.first()).toHaveValue("example.com/bunny");
  await expect(labels.nth(1)).toHaveValue("Video");
  await expect(tuckedAway).toBeHidden({ timeout: 6_000 });

  // The links, refused: the wrong one is marked, and stays marked as it moves.
  await main.getByRole("button", { name: "Save links" }).click();
  await expect(addresses.nth(1)).toHaveAccessibleDescription(
    "Add the link's web address, or remove this link.",
  );
  await expect(addresses.nth(1)).toBeFocused();
  await expect(addresses.first()).not.toHaveAttribute("aria-invalid");
  await expect(labels.first()).toHaveValue("Written notes");
  await main.getByRole("button", { name: "Move up" }).nth(1).click();
  await expect(addresses.first()).toHaveAttribute("aria-invalid", "true");
  await addresses.first().fill("youtu.be/dQw4w9WgXcQ");
  await main.getByRole("button", { name: "Save links" }).click();
  await expect(tuckedAway).toBeVisible();
  // They show as they were saved.
  await expect(addresses.first()).toHaveValue("https://youtu.be/dQw4w9WgXcQ");
  await expect(addresses.nth(1)).toHaveValue("https://example.com/bunny");
  await expect(addresses.first()).not.toHaveAttribute("aria-invalid");

  // Changed again from there, without leaving the page.
  await main.getByRole("button", { name: "Remove link" }).nth(1).click();
  await main.getByRole("button", { name: "Save links" }).click();
  await expect(main.getByRole("button", { name: "Save links" })).toBeEnabled();
  await expect(page).toHaveURL(editUrl);
  await page.reload();
  await expect(addresses).toHaveCount(1);
  await expect(addresses).toHaveValue("https://youtu.be/dQw4w9WgXcQ");
  await expect(labels).toHaveValue("Video");
  await expect(notes).toHaveValue("Floppy ears.");

  // The pattern's page has all of it.
  await main.getByRole("link", { name: "Back to the pattern" }).click();
  await expect(
    main.getByRole("heading", { level: 1, name: "Wide-awake bunny" }),
  ).toBeVisible();
  await expect(main.getByRole("heading", { name: "Notes" })).toBeVisible();
  await expect(main.getByText("Floppy ears.")).toBeVisible();
  await expect(main.getByRole("link", { name: /^Video/ })).toBeVisible();
});

test("a pattern part whose save fails unexpectedly keeps what was typed", async ({
  page,
}) => {
  await newMaker(page);
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Sleepy bunny");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await page.goto(`${page.url()}/edit`);
  const main = page.getByRole("main");
  const notes = main.getByRole("textbox", { name: "Notes" });
  const address = main.getByRole("textbox", { name: "Web address" });
  await notes.fill("Floppy ears.");
  await address.fill("example.com/bunny");

  await page.route("**/patterns/*/edit", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  for (const save of ["Save notes", "Save links"]) {
    await main.getByRole("button", { name: save }).click();
    await expect(main.getByRole("button", { name: save })).toBeEnabled();
  }
  await expect(main.getByRole("alert")).toHaveText([
    "That didn't save. Your work is still here, so try again in a moment.",
    "That didn't save. Your work is still here, so try again in a moment.",
  ]);
  await expect(notes).toHaveValue("Floppy ears.");
  await expect(address).toHaveValue("example.com/bunny");

  await page.unroute("**/patterns/*/edit");
  await main.getByRole("button", { name: "Save notes" }).click();
  await expect(main.getByRole("alert")).toHaveCount(1);
  await main.getByRole("button", { name: "Save links" }).click();
  await expect(main.getByRole("alert")).toHaveCount(0);
  await expect(address).toHaveValue("https://example.com/bunny");
  await page.reload();
  await expect(notes).toHaveValue("Floppy ears.");
  await expect(address).toHaveValue("https://example.com/bunny");
});
