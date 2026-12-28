import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";
import {
  addPart,
  editPattern,
  openPart,
  partList,
  region,
  sectionButton,
} from "./support/patterns";

// The edit page keeps the maker's place in its address, and what they typed.

/** A new pattern's edit page. */
async function newPattern(page: Page) {
  await newMaker(page);
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Sleepy bunny");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await editPattern(page);
}

const openPartButton = (page: Page) =>
  partList(page).locator('[aria-current="true"]');

test("the address keeps the section and the part", async ({ page }) => {
  await newPattern(page);
  await addPart(page, "Head");
  await addPart(page, "Ear");
  await expect(openPartButton(page)).toHaveText(/^Ear\s*0 rows$/);
  // Its first row is next.
  const ear = region(page, "Ear");
  await expect(ear.getByLabel("Instruction")).toBeFocused();
  await addPart(page, "Tail");
  await openPart(page, "Ear");

  // A row half typed stays while another part, or section, is open.
  await ear.getByLabel("Instruction").fill("4 sc in MR");
  await openPart(page, "Head");
  await sectionButton(page, "Calls for").click();
  await expect(sectionButton(page, "Calls for")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(partList(page)).toBeHidden();
  const callsFor = region(page, "Calls for");
  await expect(callsFor).toBeVisible();

  // Reload keeps the section, and the part behind it.
  await page.reload();
  await expect(callsFor).toBeVisible();
  await expect(partList(page)).toBeHidden();
  await sectionButton(page, "Parts").click();
  await expect(region(page, "Head")).toBeVisible();

  // Back goes through them, one at a time.
  await page.goBack();
  await expect(callsFor).toBeVisible();
  await page.goBack();
  await expect(region(page, "Head")).toBeVisible();
  await page.goBack();
  await expect(ear).toBeVisible();

  // Deleting the open part opens the one that takes its place.
  await ear.getByRole("button", { name: "Delete" }).click();
  await expect(region(page, "Tail")).toBeVisible();
  await expect(openPartButton(page)).toHaveText(/^Tail/);
  await page.reload();
  await expect(region(page, "Tail")).toBeVisible();
  await region(page, "Tail").getByRole("button", { name: "Delete" }).click();
  await expect(region(page, "Head")).toBeVisible();
  await region(page, "Head").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No parts yet.")).toBeVisible();
});

test("the first part stays open as it moves", async ({ page }) => {
  await newPattern(page);
  await addPart(page, "Head");
  await addPart(page, "Ear");
  // Without a part in the address, the first is open.
  await page.goto(page.url().replace(/\?.*/, ""));
  const head = region(page, "Head");
  await head.getByRole("button", { name: "Move down" }).click();
  await expect(partList(page).getByRole("listitem")).toHaveText([
    /^Ear/,
    /^Head/,
  ]);
  await expect(head).toBeVisible();
  await expect(openPartButton(page)).toHaveText(/^Head/);
});

test("what's typed stays through sections, parts and other saves", async ({
  page,
}) => {
  await newPattern(page);
  const notes = page.getByRole("textbox", { name: "Notes" });
  await notes.fill("Floppy ears.");
  await addPart(page, "Head");
  await addPart(page, "Ear");
  const instruction = (part: string) =>
    region(page, part).getByLabel("Instruction");
  await instruction("Ear").fill("4 sc in MR");
  await openPart(page, "Head");
  await instruction("Head").fill("6 sc in MR");
  await region(page, "Head").getByRole("button", { name: "Add row" }).click();
  await expect(instruction("Head")).toHaveValue("");
  await sectionButton(page, "Calls for").click();
  const requirement = region(page, "Add a requirement");
  await requirement.getByLabel("Name").fill("Colour A");
  await sectionButton(page, "Parts").click();
  await openPart(page, "Ear");
  await expect(instruction("Ear")).toHaveValue("4 sc in MR");
  await expect(notes).toHaveValue("Floppy ears.");
  await sectionButton(page, "Calls for").click();
  await expect(requirement.getByLabel("Name")).toHaveValue("Colour A");
});

test("on a phone, a part chosen from a long list comes into view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await newPattern(page);
  for (const part of ["Head", "Ear", "Arm", "Leg", "Tail"]) {
    await addPart(page, part);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await openPart(page, "Head");
  await expect(
    region(page, "Head").getByRole("heading", { name: "Head" }),
  ).toBeInViewport();
});

test("a laptop has room for the right column beside the parts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await newPattern(page);
  await addPart(page, "Head");
  const tops = [];
  for (const name of ["Parts", "Head", "Files and links"]) {
    tops.push((await region(page, name).boundingBox())!.y);
  }
  expect(new Set(tops).size).toBe(1);
});
