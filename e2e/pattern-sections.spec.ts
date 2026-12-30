import { expect, test, type Page } from "@playwright/test";

import {
  addPart,
  openPart,
  openPreview,
  partList,
  region,
  sectionButton,
  startPattern,
} from "./support/patterns";

// The edit page keeps the maker's place in its address, and what they typed.

const openPartButton = (page: Page) =>
  partList(page).locator('[aria-current="true"]');

test("the address keeps the section and the part", async ({ page }) => {
  await startPattern(page);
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

test("Back opens the part before while the page still loads", async ({
  page,
}) => {
  await startPattern(page);
  for (const part of ["Head", "Ear", "Tail"]) await addPart(page, part);
  await openPart(page, "Ear");
  await openPart(page, "Head");
  await sectionButton(page, "Calls for").click();
  await page.reload();
  await expect(region(page, "Calls for")).toBeVisible();

  // Back past a reload, Next.js may load the page twice: the second time is
  // when Back used to change the address alone, and the buttons stopped.
  let loads = 0;
  const loadsAgain = page
    .waitForRequest(
      (request) => /\/edit\?.*_rsc=/.test(request.url()) && ++loads === 2,
      { timeout: 2_000 },
    )
    .catch(() => null);
  await page.goBack();
  await expect(region(page, "Head")).toBeVisible();
  await loadsAgain;
  await page.goBack();
  await expect(region(page, "Ear")).toBeVisible();
  await openPart(page, "Tail");
  await sectionButton(page, "Gauge").click();
  await expect(region(page, "Gauge")).toBeVisible();
});

test("the first part stays open as it moves", async ({ page }) => {
  await startPattern(page);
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
  await startPattern(page);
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

test("gauge, abbreviations and finishing are written in sections of their own", async ({
  page,
}) => {
  await startPattern(page);
  await expect(
    page.getByRole("group", { name: "Sections" }).getByRole("button"),
  ).toHaveText(["Calls for", "Gauge", "Abbreviations", "Parts", "Finishing"]);
  const editUrl = page.url();
  const main = page.getByRole("main");
  const headings = main.getByRole("heading", { level: 2 });
  const tuckedAway = page
    .getByRole("status")
    .filter({ hasText: "Tucked away." });
  const abbreviations = region(page, "Abbreviations");
  /** Each abbreviation listed, with its full name. */
  const listed = async () => {
    const terms = await abbreviations.getByRole("term").allTextContents();
    const names = await abbreviations.getByRole("definition").allTextContents();
    return terms.map((term, index) => `${term}: ${names[index]}`);
  };

  // With nothing in them, the pattern's page leaves them all out.
  await sectionButton(page, "Abbreviations").click();
  await expect(
    abbreviations.getByText("No stitches in your rows yet."),
  ).toBeVisible();
  await openPreview(page);
  const beside = ["Files and links", "Made from this", "Notes"];
  await expect(headings).toHaveText(beside);

  // The abbreviations fill in from the rows; one not in stitches adds none.
  await page.goto(editUrl);
  await addPart(page, "Head");
  const head = region(page, "Head");
  for (const row of ["6 sc in MR", "BLO: sc2tog x3", "Sew on 2 dc ears"]) {
    await head.getByLabel("Instruction").fill(row);
    await head.getByRole("button", { name: "Add row" }).click();
    await expect(head.getByLabel("Instruction")).toHaveValue("");
  }
  await sectionButton(page, "Abbreviations").click();
  const usTerms = [
    "MR: magic ring",
    "sc: single crochet",
    "sc dec: single crochet decrease",
    "BLO: back loop only",
  ];
  await expect.poll(listed).toEqual(usTerms);

  // Each text saves alone: what's typed in the others stays, unsaved.
  const texts = [
    ["Gauge", "Gauge", "Save gauge", "22 sc × 24 rounds = 10 cm"],
    [
      "Abbreviations",
      "Your own abbreviations",
      "Save abbreviations",
      "bob – bobble stitch",
    ],
    ["Finishing", "Finishing", "Save finishing", "Sew on the ears."],
  ] as const;
  const box = (section: string, label: string) =>
    region(page, section).getByRole("textbox", { name: label });
  for (const [section, label, , text] of texts) {
    await sectionButton(page, section).click();
    await box(section, label).fill(text);
  }
  for (const [section, label, save, text] of texts) {
    await sectionButton(page, section).click();
    await region(page, section).getByRole("button", { name: save }).click();
    await expect(tuckedAway).toBeVisible();
    await expect(box(section, label)).toHaveValue(text);
    await expect(tuckedAway).toBeHidden({ timeout: 6_000 });
  }
  await expect(page).toHaveURL(/section=finishing/);

  // The pattern's page has them in the order they're followed.
  await openPreview(page);
  await expect(headings).toHaveText([
    "Gauge",
    "Abbreviations",
    "Parts",
    "Finishing",
    ...beside,
  ]);
  expect(await listed()).toEqual(usTerms);
  for (const [section, , , text] of texts) {
    await expect(region(page, section).getByText(text)).toBeVisible();
  }
});

test("on a phone, a part chosen from a long list comes into view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await startPattern(page);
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
  await startPattern(page);
  await addPart(page, "Head");
  const tops = [];
  for (const name of ["Parts", "Head", "Files and links"]) {
    tops.push((await region(page, name).boundingBox())!.y);
  }
  expect(new Set(tops).size).toBe(1);
});
