import { expect, test, type Page } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { filterButton, panel } from "./support/filters";
import { newEmailAddress } from "./support/mailbox";
import {
  addPart,
  editPattern,
  newPattern,
  openPart,
  partList,
  region,
  sectionButton,
} from "./support/patterns";

/** Adds a row to the part `part` through its open add-row form. */
async function addRow(
  page: Page,
  part: string,
  row: { instruction: string; stitches?: string; note?: string },
) {
  const section = region(page, part);
  await section.getByLabel("Instruction").fill(row.instruction);
  await section.getByLabel("Stitches").fill(row.stitches ?? "");
  await section.getByLabel("Note").fill(row.note ?? "");
  await section.getByRole("button", { name: "Add row" }).click();
  await expect(section.getByLabel("Instruction")).toHaveValue("");
}

/** The rows of `part` as shown: "1. 6 sc in MR (6)". */
function rowsOf(page: Page, part: string) {
  return region(page, part).getByRole("listitem");
}

test("maker writes a pattern's instructions part by part, row by row", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);

  await newPattern(page);
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(page.getByText("Nothing written yet.")).toBeVisible();
  await editPattern(page);
  await expect(sectionButton(page, "Parts")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Parts, one of them made twice.
  await addPart(page, "Head");
  await addPart(page, "Ear", "2");
  await expect(region(page, "Ear")).toContainText("Make 2");
  // Only one is open at a time.
  await expect(region(page, "Head")).toBeHidden();
  await openPart(page, "Head");
  await expect(region(page, "Ear")).toBeHidden();

  // Rows, typed one after another.
  await addRow(page, "Head", { instruction: "6 sc in MR", stitches: "6" });
  await addRow(page, "Head", { instruction: "inc x6", stitches: "12" });
  await addRow(page, "Head", {
    instruction: "(sc, inc) x6",
    stitches: "18",
    note: "Place the eyes",
  });
  await expect(rowsOf(page, "Head")).toHaveText([
    /^1\..*6 sc in MR \(6\)/,
    /^2\..*inc x6 \(12\)/,
    /^3\..*\(sc, inc\) x6 \(18\).*Place the eyes/,
  ]);

  // Tapping a row offers its actions: move the last one up.
  const head = region(page, "Head");
  await head.getByRole("button", { name: /Row 3/ }).click();
  await head
    .getByRole("group", { name: "Row 3: actions" })
    .getByRole("button", { name: "Move up" })
    .click();
  // It stays selected under its new number.
  const moved = head.getByRole("group", { name: "Row 2: actions" });
  await expect(rowsOf(page, "Head")).toHaveText([
    /^1\..*6 sc in MR/,
    /^2\..*\(sc, inc\) x6/,
    /^3\..*inc x6/,
  ]);

  // Duplicate it, then delete the original: numbers close up.
  await moved.getByRole("button", { name: "Duplicate" }).click();
  await expect(rowsOf(page, "Head")).toHaveCount(4);
  await moved.getByRole("button", { name: "Delete" }).click();
  await expect(rowsOf(page, "Head")).toHaveText([
    /^1\..*6 sc in MR/,
    /^2\..*\(sc, inc\) x6/,
    /^3\..*inc x6/,
  ]);

  // Edit a row.
  await head.getByRole("button", { name: /Row 3/ }).click();
  await head
    .getByRole("group", { name: "Row 3: actions" })
    .getByRole("button", { name: "Edit" })
    .click();
  await head.getByLabel("Row 3").fill("inc x6, sc around");
  await head.getByRole("button", { name: "Save" }).click();
  await expect(rowsOf(page, "Head").nth(2)).toContainText("inc x6, sc around");

  // A refused row keeps what was typed.
  await openPart(page, "Ear");
  await addRow(page, "Ear", { instruction: "4 sc in MR", stitches: "4" });
  const ear = region(page, "Ear");
  await ear.getByLabel("Instruction").fill("inc x4");
  await ear.getByLabel("Stitches").fill("eight");
  await ear.getByRole("button", { name: "Add row" }).click();
  // It marks the stitches, the input to fix.
  const stitches = ear.getByLabel("Stitches");
  await expect(stitches).toHaveAttribute("aria-invalid", "true");
  await expect(stitches).toHaveAccessibleDescription(
    /^Add the stitches as a whole number above 0, like 24, or leave it blank\./,
  );
  await expect(stitches).toBeFocused();
  await expect(ear.getByLabel("Instruction")).toHaveValue("inc x4");

  // Move the ears above the head.
  await ear
    .getByRole("group", { name: "Ear: actions" })
    .getByRole("button", { name: "Move up" })
    .click();
  await expect(partList(page).getByRole("listitem")).toHaveText([
    /^Ear\s*1 row$/,
    /^Head\s*3 rows$/,
  ]);
  await expect(ear).toBeVisible();

  // The pattern shows the instructions grouped by part.
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  const instructions = region(page, "Parts");
  await expect(instructions.getByRole("heading", { level: 3 })).toHaveText([
    /Ear.*Make 2/,
    "Head",
  ]);
  // As shown: a part's first row has its name again, for paper only.
  await expect(instructions.getByRole("listitem")).toHaveText(
    [
      /^1\.[^]*4 sc in MR \(4\)/,
      /^1\.[^]*6 sc in MR \(6\)/,
      /^2\.[^]*\(sc, inc\) x6 \(18\)[^]*Place the eyes/,
      /^3\.[^]*inc x6, sc around/,
    ],
    { useInnerText: true },
  );

  // The instructions' own page, from before they were on the edit page,
  // leads to them.
  const pattern = page.url();
  await page.goto(`${pattern}/instructions`);
  await expect(page).toHaveURL(`${pattern}/edit`);
  await expect(ear).toBeVisible();

  // And the pattern list finds it by its written rows.
  await page.goto("/patterns?view=making");
  await filterButton(page).click();
  await panel(page)
    .getByRole("checkbox", { name: "Written rows 1 pattern" })
    .check();
  await expect(page).toHaveURL(/content=rows/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: /Sleepy bunny/ })).toBeVisible();
});

test("maker types rows with the stitch buttons, in their own terms", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);

  await newPattern(page, "Round cushion");
  await addPart(page, "Top");

  // The buttons type at the cursor, joined the way rows are written.
  const top = region(page, "Top");
  const bar = top.getByRole("group", { name: "Stitch buttons" });
  const instruction = top.getByLabel("Instruction");
  await instruction.fill("6");
  await bar.getByRole("button", { name: "Insert sc" }).click();
  await expect(instruction).toHaveValue("6 sc");
  await bar.getByRole("button", { name: "Insert Group" }).click();
  await bar.getByRole("button", { name: "Insert sc" }).click();
  await bar.getByRole("button", { name: "Insert inc" }).click();
  await expect(instruction).toHaveValue("6 sc, (sc, inc)");
  await expect(instruction).toBeFocused();
  await page.keyboard.press("End");
  await bar.getByRole("button", { name: "Insert Repeat" }).click();
  await page.keyboard.type("6");
  await expect(instruction).toHaveValue("6 sc, (sc, inc) x6");

  // The row is read as stitches, repeats and all.
  await expect(top.getByText("Reads as 24 stitches:")).toBeVisible();
  await expect(
    top.getByRole("list", { name: "Reads as" }).getByRole("listitem"),
  ).toHaveCount(18);

  // A count that doesn't add up is pointed out, before and after saving.
  await top.getByLabel("Stitches").fill("20");
  await expect(
    top.getByText("The stitches add up to 24, not 20."),
  ).toBeVisible();
  await top.getByRole("button", { name: "Add row" }).click();
  await expect(instruction).toHaveValue("");
  await expect(
    top.getByText("The stitches add up to 24, not 20."),
  ).toBeVisible();

  // Rows it can't read are saved as written.
  await instruction.fill("sc in each st around");
  await expect(top.getByText("Not read as stitches")).toBeVisible();

  // In UK terms, the buttons and rows use UK names.
  await page.goto("/settings");
  await page.getByLabel("UK terms").check();
  await page.getByRole("button", { name: "Save stitch names" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goBack();
  await page.reload();
  await top.getByRole("button", { name: "Add row" }).click();
  await expect(bar.getByRole("button", { name: "Insert htr" })).toBeVisible();
  await instruction.fill("dc 4, htr2tog");
  await expect(top.getByText("Reads as 5 stitches:")).toBeVisible();
  await top.getByRole("button", { name: "Add row" }).click();
  await expect(instruction).toHaveValue("");

  // So do the abbreviations: a dc is a UK double crochet.
  await sectionButton(page, "Abbreviations").click();
  const abbreviations = region(page, "Abbreviations");
  await expect(abbreviations.getByRole("term")).toHaveText(["dc", "htr dec"]);
  await expect(abbreviations.getByRole("definition")).toHaveText([
    "double crochet",
    "half treble crochet decrease",
  ]);
});
