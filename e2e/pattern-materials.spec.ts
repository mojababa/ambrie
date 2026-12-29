import { expect, test, type Page } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";
import { addToInventory } from "./support/inventory";
import { editPattern, newPattern, sectionButton } from "./support/patterns";

/** Slows what the page downloads, as a poor connection does, until undone. */
async function slowDownloads(page: Page) {
  const network = await page.context().newCDPSession(page);
  await network.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: 20_000,
    uploadThroughput: -1,
  });
  return () => network.detach();
}

/** What the pattern calls for, on its edit page and its own. */
function callsFor(page: Page) {
  return page.getByRole("region", { name: "Calls for" });
}

/** The pattern's requirements as listed. */
function requirements(page: Page) {
  return callsFor(page).getByRole("listitem");
}

test("maker lists what a pattern calls for", async ({ page }) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);

  // A yarn to suggest, counted in grams.
  await addToInventory(page, { name: "Cotton DK", unit: "Grams" });

  await newPattern(page);
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Sleepy bunny" }),
  ).toBeVisible();
  await expect(callsFor(page)).toHaveCount(0);
  await editPattern(page);
  await sectionButton(page, "Calls for").click();

  const add = page.getByRole("region", { name: "Add a requirement" });
  await add.getByLabel("Name").fill("Colour A – main");
  await add.getByLabel("Kind of material").selectOption({ label: "Yarn" });
  await add.getByLabel("Description").fill("DK cotton");
  await add.getByLabel("Quantity").fill("100");
  // Picking the material takes its unit.
  await add
    .getByLabel("Suggested material")
    .selectOption({ label: "Cotton DK" });
  await expect(add.getByLabel("Unit")).toHaveValue("gram");
  // Once the form is blank, the next one can be filled in: nothing of it is
  // lost when the page is done updating, however long that takes.
  const fullSpeed = await slowDownloads(page);
  await add.getByRole("button", { name: "Add a requirement" }).click();
  await expect(add.getByLabel("Name")).toHaveValue("");

  await add.getByLabel("Name").fill("Eyes");
  await add
    .getByLabel("Kind of material")
    .selectOption({ label: "Safety eyes" });
  await add.getByLabel("Quantity").fill("0");
  await add.getByLabel("Unit").selectOption({ label: "Pieces" });
  // The quantity is marked with the unit chosen.
  await expect(add.getByText("pcs", { exact: true })).toBeVisible();
  await add.getByRole("button", { name: "Add a requirement" }).click();
  await fullSpeed();
  const quantity = add.getByLabel("Quantity");
  await expect(quantity).toHaveAttribute("aria-invalid", "true");
  await expect(quantity).toHaveAccessibleDescription(
    /^Add an amount above 0, with up to 3 decimals, like 1500 or 2\.5\./,
  );
  await expect(quantity).toBeFocused();
  await add.getByLabel("Quantity").fill("2");
  await add.getByRole("button", { name: "Add a requirement" }).click();

  await expect(requirements(page)).toHaveText([
    /Colour A – main.*100 grams.*Yarn · DK cotton · Suggested: Cotton DK/,
    /Eyes.*2 pieces.*Safety eyes/,
  ]);

  // Reorder, then edit the eyes.
  const eyes = page.getByRole("group", { name: "Eyes: actions" });
  await eyes.getByRole("button", { name: "Move up" }).click();
  await expect(requirements(page)).toHaveText([/^Eyes/, /^Colour A – main/]);
  await eyes.getByRole("button", { name: "Edit" }).click();
  await callsFor(page).getByLabel("Name").first().fill("Safety eyes");
  await callsFor(page).getByLabel("Description").first().fill("10 mm");
  await callsFor(page).getByRole("button", { name: "Save" }).click();
  await expect(requirements(page).first()).toHaveText(
    /Safety eyes.*2 pieces.*Safety eyes · 10 mm/,
  );

  // The pattern lists what it calls for.
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(page).toHaveURL(/\/patterns\/[0-9a-f-]{36}$/);
  await expect(requirements(page)).toHaveText([
    /Safety eyes.*2 pieces/,
    /Colour A – main.*100 grams/,
  ]);

  // The requirements' own page, from before they were on the edit page,
  // leads to their section.
  await page.goto(`${page.url()}/materials`);
  await expect(page).toHaveURL(/\/edit\?section=calls-for$/);

  // Delete one.
  await page
    .getByRole("group", { name: "Safety eyes: actions" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(requirements(page)).toHaveText([/^Colour A – main/]);
});
