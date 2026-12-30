import { expect, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { pngFile } from "./support/files";
import { filterButton, panel, search } from "./support/filters";
import {
  addPart,
  addRow,
  editUrl,
  markTested,
  newPattern,
  region,
  sectionButton,
  submitNewPattern,
  viewLink,
  writeText,
} from "./support/patterns";

/**
 * Patterns end to end, on a phone: one is written from its name to its
 * finishing, found again once it's Tested, read in UK terms, copied, and
 * made into a project.
 */
test("maker writes a pattern, finds it, reads it in UK terms, copies it and starts a project", async ({
  page,
}) => {
  await newMaker(page);
  const main = page.getByRole("main");
  const card = (name: string) =>
    main.getByRole("listitem").filter({
      has: page.getByRole("link", { name, exact: true }),
    });

  // Just a name, and it opens for writing.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Patterns" })
    .click();
  await expect(main.getByText("No patterns saved.")).toBeVisible();
  await main.getByRole("link", { name: "New pattern" }).click();
  await submitNewPattern(page, "Sleepy bunny");

  // Every section, on the one page.
  await sectionButton(page, "Calls for").click();
  const requirement = region(page, "Add a requirement");
  await requirement.getByLabel("Name").fill("Colour A – main");
  await requirement
    .getByLabel("Kind of material")
    .selectOption({ label: "Yarn" });
  await requirement.getByLabel("Quantity").fill("100");
  await requirement.getByLabel("Unit").selectOption({ label: "Grams" });
  await requirement.getByRole("button", { name: "Add a requirement" }).click();
  await expect(region(page, "Calls for").getByRole("listitem")).toHaveText([
    /Colour A – main.*100 grams.*Yarn/,
  ]);
  await writeText(page, "Gauge", "22 sc = 10 cm");
  await sectionButton(page, "Parts").click();
  await addPart(page, "Head");
  await addRow(page, "Head", "6 sc in MR");
  await addRow(page, "Head", "(sc, inc) x 3");
  await writeText(page, "Finishing", "Sew the ears on with sc.");
  await page
    .getByLabel("Add PDFs or pictures")
    .setInputFiles([pngFile("Front.png", [230, 120, 150])]);
  await expect(
    page.getByRole("group", { name: "Front.png: actions" }),
  ).toBeVisible();
  await markTested(page);

  // Another one, still in the making, for the list to leave out.
  await newPattern(page, "Bunny blanket");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Patterns" })
    .click();

  // Found by typing, then by ticking.
  await expect(viewLink(page, "Ready to make")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await search(page).fill("scarf");
  await expect(main.getByText("Nothing matches that.")).toBeVisible();
  await search(page).fill("bunny");
  await expect(main.getByRole("status")).toHaveText("1 pattern");
  await expect(card("Sleepy bunny")).toContainText("Not made yet");
  await filterButton(page).click();
  await panel(page)
    .getByRole("group", { name: "Contains" })
    .getByRole("checkbox", { name: "Written rows" })
    .check();
  await panel(page).getByRole("button", { name: "Show 1 pattern" }).click();
  await expect(panel(page)).toBeHidden();
  await card("Sleepy bunny")
    .getByRole("link", { name: "Sleepy bunny", exact: true })
    .click();

  // Read from top to bottom, in the terms of a friend in the UK.
  await expect(
    main.getByRole("heading", { level: 1, name: "Sleepy bunny" }),
  ).toBeVisible();
  const pattern = page.url();
  await expect(region(page, "Calls for")).toContainText("Colour A – main");
  await expect(region(page, "Parts")).toContainText("6 sc in MR");
  await main.getByRole("button", { name: "UK terms" }).click();
  await expect(region(page, "Gauge")).toContainText("22 dc = 10 cm");
  await expect(region(page, "Abbreviations")).toContainText("double crochet");
  await expect(region(page, "Parts")).toContainText("6 dc in MR");
  await expect(region(page, "Finishing")).toContainText("ears on with dc.");

  // A copy to change opens for editing, and waits in In the making.
  await main.getByRole("button", { name: "Make a copy" }).click();
  await expect(page).toHaveURL(editUrl);
  await expect(
    main.getByRole("heading", { level: 1, name: "Sleepy bunny (copy)" }),
  ).toBeVisible();
  await page.goto("/patterns");
  await expect(viewLink(page, "Ready to make")).toContainText("1");
  await viewLink(page, "In the making").click();
  await expect(card("Sleepy bunny (copy)")).toContainText("1 part · 2 rows");

  // The project keeps the pattern, down to its finishing.
  await page.goto(pattern);
  await main.getByRole("link", { name: "Start a project" }).click();
  await main.getByRole("button", { name: "Start project" }).click();
  await expect(main.getByText("Wishlist · From the pattern")).toBeVisible();
  await expect(region(page, "Finishing")).toContainText(
    "Sew the ears on with sc.",
  );
  await page.goto(pattern);
  await expect(region(page, "Made from this")).toContainText(
    /Sleepy bunny\s*Wishlist/,
  );
});
