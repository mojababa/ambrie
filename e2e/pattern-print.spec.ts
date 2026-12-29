import { expect, test, type Page } from "@playwright/test";

import { pngFile } from "./support/files";
import {
  addPart,
  editPattern,
  region,
  sectionButton,
  startPattern,
} from "./support/patterns";
import { printout } from "./support/printout";

// A pattern on paper: what the browser's print command makes of its page.

const main = (page: Page) => page.getByRole("main");

const backToPattern = (page: Page) =>
  main(page).getByRole("link", { name: "Back to the pattern" }).click();

const printButton = (page: Page) =>
  main(page).getByRole("button", { name: "Print", exact: true });

/** Adds a row to the open part, called `part`. */
async function addRow(page: Page, part: string, instruction: string) {
  const open = region(page, part);
  await open.getByLabel("Instruction").fill(instruction);
  await open.getByRole("button", { name: "Add row" }).click();
  await expect(open.getByLabel("Instruction")).toHaveValue("");
}

/** Writes one of the pattern's texts on its edit page, and saves it. */
async function write(
  page: Page,
  section: "Gauge" | "Abbreviations" | "Finishing",
  text: string,
) {
  await sectionButton(page, section).click();
  await region(page, section).getByRole("textbox").fill(text);
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  const save = region(page, section).getByRole("button", {
    name: `Save ${section.toLowerCase()}`,
  });
  await save.click();
  await (await saved).finished();
  await expect(save).toBeEnabled();
}

test("a printed pattern holds what's written, in the terms showing, dark on white", async ({
  page,
}) => {
  // The print window can't be seen from here: count how often it's asked for.
  await page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = String(
        Number(document.documentElement.dataset.printed ?? 0) + 1,
      );
    };
  });
  await startPattern(page);

  // Not offered until something is written: a part without rows, a picture
  // and notes aren't something to follow.
  await page.getByRole("textbox", { name: "Notes" }).fill("For Mila.");
  await main(page).getByRole("button", { name: "Save notes" }).click();
  await page
    .getByLabel("Add PDFs or pictures")
    .setInputFiles([pngFile("Front.png", [230, 120, 150])]);
  await expect(
    page.getByRole("group", { name: "Front.png: actions" }),
  ).toBeVisible();
  await addPart(page, "Head");
  await backToPattern(page);
  await expect(main(page)).toContainText("Nothing written yet.");
  await expect(printButton(page)).toHaveCount(0);

  await editPattern(page);
  await write(page, "Gauge", "22 sc = 10 cm");
  await backToPattern(page);
  await expect(printButton(page)).toBeVisible();

  await editPattern(page);
  await write(page, "Abbreviations", "bob – 5 dc together");
  await write(page, "Finishing", "Weave in the ends.");
  await sectionButton(page, "Parts").click();
  await addRow(page, "Head", "2 sc, dc");
  await backToPattern(page);

  await printButton(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-printed", "1");

  const usSheet = [
    "Sleepy bunny",
    "Gauge 22 sc = 10 cm",
    "Abbreviations sc single crochet dc double crochet bob – 5 dc together",
    "Parts Head 1. 2 sc, dc",
    "Finishing Weave in the ends.",
  ].join(" ");
  expect(await printout(page)).toEqual([usSheet]);

  await main(page).getByRole("button", { name: "UK terms" }).click();
  const ukSheet = [
    "Sleepy bunny",
    "Gauge 22 dc = 10 cm",
    "Abbreviations dc double crochet tr treble crochet bob – 5 tr together",
    "Parts Head 1. 2 dc, tr",
    "Finishing Weave in the ends.",
  ].join(" ");
  expect(await printout(page)).toEqual([ukSheet]);

  // The dark theme stays on the screen.
  await page.emulateMedia({ colorScheme: "dark" });
  const title = main(page).getByRole("heading", { level: 1 });
  const cream = "rgb(251, 243, 241)";
  await expect(title).toHaveCSS("color", cream);
  await page.emulateMedia({ colorScheme: "dark", media: "print" });
  await expect(title).toHaveCSS("color", "rgb(28, 26, 34)");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
});

test("a long pattern runs over pages without splitting a row or leaving a part's name behind", async ({
  page,
}) => {
  await startPattern(page);
  const parts = ["Head", "Body", "Ears"];
  const numbers = [1, 2, 3, 4, 5, 6];
  // Each is a few lines long on paper.
  const row = (part: string, number: number) =>
    `${part}-${number}-starts ${"and so on, all the way around, ".repeat(9)}${part}-${number}-ends`;
  for (const part of parts) {
    await addPart(page, part);
    for (const number of numbers) await addRow(page, part, row(part, number));
  }
  await backToPattern(page);
  await expect(region(page, "Parts")).toContainText("Ears-6-ends");

  const everything = [
    "Sleepy bunny Parts",
    ...parts.map((part) =>
      [part, ...numbers.map((n) => `${n}. ${row(part, n)}`)].join(" "),
    ),
  ].join(" ");
  // On shorter and shorter paper, the pages end at every kind of place.
  for (let height = 200; height >= 100; height -= 6) {
    const pages = await printout(page, `${height}mm`);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join(" "), `on ${height}mm`).toBe(everything);
    for (const text of pages) {
      // A page starts with a row or a part's name, never in the middle of a
      // row, and ends with a whole row.
      expect(text, `on ${height}mm`).toMatch(
        /^(Sleepy bunny|Parts Head|(Head |Body |Ears )?\d\. \w+-\d-starts)/,
      );
      expect(text, `on ${height}mm`).toMatch(/-\d-ends$/);
    }
  }
});
