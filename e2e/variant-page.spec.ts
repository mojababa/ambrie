import { expect, type Page, test } from "@playwright/test";

import { newMaker } from "./support/account";
import { addToInventory, openVariant } from "./support/inventory";

const main = (page: Page) => page.getByRole("main");
const heading = (page: Page, name: string) =>
  main(page).getByRole("heading", { level: 1, name, exact: true });
const region = (page: Page, name: string) =>
  main(page).getByRole("region", { name, exact: true });
const dots = (page: Page) =>
  main(page).getByRole("navigation", { name: "Variants" });
/** The links of the row of dots, but for the one to add another. */
const colours = (page: Page) =>
  dots(page).getByRole("link").filter({ hasNotText: "Add a variant" });

/** Presses the button `name` and accepts what it asks, which it returns. */
async function confirming(page: Page, name: string) {
  const asked = page.waitForEvent("dialog");
  // The click only ends once the question is answered.
  const click = main(page).getByRole("button", { name, exact: true }).click();
  const dialog = await asked;
  const question = dialog.message();
  await dialog.accept();
  await click;
  return question;
}

/** Adds the yarn Cotton DK, 50 g a skein, and opens its only variant. */
async function addYarn(page: Page) {
  await addToInventory(page, {
    name: "Cotton DK",
    unit: "Skeins",
    gramsPerSkein: "50",
  });
  await openVariant(page, "Cotton DK");
  await expect(heading(page, "Cotton DK")).toBeVisible();
}

/**
 * Adds a variant from the end of the row of dots, and comes back to the
 * page it was added from. The only variant there is named `firstName` with it
 * when it has no name yet. Returns the id of its material.
 */
async function addVariant(
  page: Page,
  {
    name,
    color,
    firstName,
  }: { name: string; color: string; firstName?: string },
) {
  const from = page.url();
  await dots(page).getByRole("link", { name: "Add a variant" }).click();
  await expect(main(page).getByLabel("Material name")).toHaveValue("Cotton DK");
  const itemId = new URL(page.url()).searchParams.get("item");
  await main(page).getByLabel("Variant name").fill(name);
  if (firstName) {
    await main(page)
      .getByLabel("Name for the variant you have")
      .fill(firstName);
  }
  await main(page).getByLabel("Pick a colour").fill(color);
  await main(page).getByRole("button", { name: "Add to inventory" }).click();
  await expect(page).toHaveURL("/inventory");
  await page.goto(from);
  await expect(dots(page).getByRole("link", { name })).toBeVisible();
  return itemId;
}

test("a maker edits a variant and its material, and moves between its colours", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  const mintUrl = page.url();
  await expect(main(page)).toContainText("Yarn · 50 g per skein");
  await expect(colours(page)).toHaveCount(1);

  // Its own name, colour and notes, without leaving the page.
  await region(page, "Details").getByRole("button", { name: "Edit" }).click();
  const editing = page.getByRole("dialog", { name: "Edit variant" });
  await editing.getByLabel("Variant name").fill("Mint");
  await editing
    .getByLabel("Notes")
    .fill("From the shop in Novi Sad.\nWash at 30.");
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(editing).toBeHidden();
  await expect(heading(page, "Cotton DK - Mint")).toBeVisible();
  await expect(region(page, "Notes")).toContainText("Wash at 30.");

  // Another colour joins the row; the one looked at stays marked.
  await addVariant(page, { name: "Rose", color: "#f7a8c8" });
  await expect(page).toHaveURL(mintUrl);
  const mint = dots(page).getByRole("link", { name: "Mint" });
  const rose = dots(page).getByRole("link", { name: "Rose" });
  await expect(mint).toHaveAttribute("aria-current", "page");
  await rose.click();
  await expect(heading(page, "Cotton DK - Rose")).toBeVisible();
  await expect(rose).toHaveAttribute("aria-current", "page");
  await expect(mint).not.toHaveAttribute("aria-current");
  await expect(region(page, "Notes")).toContainText("No notes yet.");

  // The pen edits the material both belong to, and says so.
  await main(page).getByRole("button", { name: "Edit material" }).click();
  const material = page.getByRole("dialog", { name: "Edit material" });
  await expect(material).toContainText("This applies to all 2 variants");
  await material.getByLabel("Name", { exact: true }).fill("Cotton Light");
  await material.getByLabel("Metres per skein").fill("105");
  await material.getByRole("button", { name: "Save" }).click();
  await expect(material).toBeHidden();
  await expect(heading(page, "Cotton Light - Rose")).toBeVisible();
  await expect(main(page)).toContainText("50 g and 105 m per skein");
  await mint.click();
  await expect(heading(page, "Cotton Light - Mint")).toBeVisible();
});

test("the last active variant takes its material along, and says so first", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  const firstUrl = page.url();
  const itemId = await addVariant(page, {
    name: "Rose",
    color: "#f7a8c8",
    firstName: "Mint",
  });

  // The material's old address leads to its first active variant.
  await page.goto(`/inventory/items/${itemId}`);
  await expect(page).toHaveURL(firstUrl);
  await main(page)
    .getByRole("button", { name: "Archive", exact: true })
    .click();
  await expect(main(page)).toContainText("This variant is archived.");
  await page.goto(`/inventory/items/${itemId}`);
  await expect(heading(page, "Cotton DK - Rose")).toBeVisible();
  await expect(colours(page)).toHaveCount(1);

  // Rose is the last active one.
  expect(await confirming(page, "Archive")).toContain(
    "the whole material is archived",
  );
  await expect(main(page)).toContainText("This material is archived.");
  await main(page).getByRole("button", { name: "Restore" }).click();
  await expect(main(page).getByRole("status")).toHaveCount(0);

  // The pen archives the whole material too.
  await main(page).getByRole("button", { name: "Edit material" }).click();
  await page
    .getByRole("button", { name: "Archive the whole material" })
    .click();
  await expect(main(page)).toContainText("This material is archived.");
  await main(page).getByRole("button", { name: "Restore" }).click();
  await expect(main(page).getByRole("status")).toHaveCount(0);

  expect(await confirming(page, "Delete")).toContain(
    "the whole material is deleted, with its 1 archived variant",
  );
  await expect(page).toHaveURL("/inventory");
  await page.goto(firstUrl);
  await expect(heading(page, "Cotton DK - Mint")).toHaveCount(0);
  await expect(main(page).getByRole("button")).toHaveCount(0);
});

test("the inventory has a card per variant, each opening its page", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  const mintUrl = page.url();

  // Its only variant is unnamed: the card is the material's.
  await page.goto("/inventory");
  await expect(main(page)).toContainText("1 variant");
  await expect(
    main(page).getByRole("link", { name: "Cotton DK", exact: true }),
  ).toBeVisible();

  await page.goto(mintUrl);
  await region(page, "Details").getByRole("button", { name: "Edit" }).click();
  const editing = page.getByRole("dialog", { name: "Edit variant" });
  await editing.getByLabel("Variant name").fill("Mint");
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(editing).toBeHidden();
  await addVariant(page, { name: "Rose", color: "#f7a8c8" });
  await region(page, "What's left")
    .getByRole("button", { name: "Restock" })
    .click();
  const restock = page.getByRole("dialog", { name: "Restock" });
  await restock.getByLabel(/Quantity/).fill("2.5");
  await restock.getByRole("button", { name: "Save" }).click();
  await expect(restock).toBeHidden();

  await page.goto("/inventory");
  await expect(main(page)).toContainText("2 variants");
  const mint = main(page).getByRole("listitem").filter({ hasText: "Mint" });
  const rose = main(page).getByRole("listitem").filter({ hasText: "Rose" });
  await expect(mint).toContainText("2 skeins + 25 g");
  await expect(mint).toContainText("125 g");
  await expect(mint).toContainText("Free to use");
  await expect(rose).toContainText("None left");

  // The one link is named after both, and the whole card follows it.
  await expect(mint.getByRole("link")).toHaveCount(1);
  await expect(
    mint
      .getByRole("heading", { name: "Mint Cotton DK", exact: true })
      .getByRole("link", { name: "Mint Cotton DK", exact: true }),
  ).toBeVisible();
  await mint.click();
  await expect(page).toHaveURL(mintUrl);

  await page.setViewportSize({ width: 2200, height: 1200 });
  await page.goto("/inventory");
  await expect(mint).toBeVisible();
  expect((await main(page).boundingBox())!.width).toBe(1600);
});

test("a part skein is counted in grams, and shown that way", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  const whatsLeft = region(page, "What's left");
  const correct = page.getByRole("dialog", { name: "Correct count" });
  const open = () =>
    whatsLeft.getByRole("button", { name: "Correct count" }).click();
  const save = correct.getByRole("button", { name: "Save" });

  // Nothing typed is refused, though either input will do.
  await open();
  await save.click();
  await expect(correct.getByLabel("Counted (full skeins)")).toBeFocused();
  await expect(correct).toContainText("Add how much you counted");
  await correct.getByLabel("Counted (full skeins)").fill("1");
  await correct.getByLabel("Part skein (grams)").fill("32");
  await save.click();
  await expect(correct).toBeHidden();
  await expect(whatsLeft.getByText("1 skein + 32 g").first()).toBeVisible();
  await expect(whatsLeft.getByText("82 g", { exact: true })).toBeVisible();

  // Taking some off: what's left is less than a skein.
  await open();
  await expect(correct).toContainText("On hand: 1 skein + 32 g");
  await correct.getByLabel("Remove").check();
  await correct.getByLabel("Difference (full skeins)").fill("1");
  await correct.getByLabel("Part skein (grams)").fill("10");
  await save.click();
  await expect(correct).toBeHidden();
  await expect(whatsLeft.getByText("22 g").first()).toBeVisible();
  await expect(region(page, "Stock history")).toContainText("−1.2 skeins");

  // An entry is edited as it's stored.
  await region(page, "Stock history")
    .getByRole("button", { name: "Edit" })
    .first()
    .click();
  const editing = page.getByRole("dialog", { name: "Edit adjustment" });
  await expect(editing.getByLabel("Difference (skeins)")).toHaveValue("1.2");
  await editing.getByRole("button", { name: "Cancel" }).click();

  // Restock shows it so too, but skeins are bought whole.
  await page.goto("/inventory/restock");
  await expect(main(page).getByText("On hand: 22 g")).toBeVisible();
  await expect(main(page).getByLabel("Part skein (grams)")).toHaveCount(0);
});

test("a variant's page leads to where its projects stopped, and to patterns for it", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  const firstUrl = page.url();
  await expect(region(page, "Used in projects")).toContainText(
    "Not reserved for any project.",
  );
  await expect(region(page, "Patterns that call for it")).toHaveCount(0);
  await addVariant(page, {
    name: "Rose",
    color: "#f7a8c8",
    firstName: "Mint",
  });
  await dots(page).getByRole("link", { name: "Rose" }).click();
  await expect(heading(page, "Cotton DK - Rose")).toBeVisible();
  const roseUrl = page.url();

  // A bear in Rose: a Body and a Head, of two rows each.
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Bear");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await page.getByRole("link", { name: "Add requirements" }).click();
  const add = region(page, "Add a requirement");
  await add.getByLabel("Name").fill("Colour A");
  await add.getByLabel("Kind of material").selectOption({ label: "Yarn" });
  await add.getByLabel("Quantity").fill("100");
  await add.getByLabel("Unit").selectOption({ label: "Grams" });
  await add
    .getByLabel("Suggested material")
    .selectOption({ label: "Cotton DK" });
  await add.getByLabel("Suggested variant").selectOption({ label: "Rose" });
  await add.getByRole("button", { name: "Add a requirement" }).click();
  await expect(add.getByLabel("Name")).toHaveValue("");
  await page.goto("/patterns");
  await page.getByRole("link", { name: "Bear" }).click();
  await page.getByRole("link", { name: "Write instructions" }).click();
  for (const part of ["Body", "Head"]) {
    const addPart = region(page, "Add part");
    await addPart.getByLabel("Part name").fill(part);
    await addPart.getByRole("button", { name: "Add part" }).click();
    for (const row of ["6 sc in MR", "inc x6"]) {
      const instruction = region(page, part).getByLabel("Instruction");
      await instruction.fill(row);
      await region(page, part).getByRole("button", { name: "Add row" }).click();
      await expect(instruction).toHaveValue("");
    }
  }

  // The pattern is listed for both variants, and says when it's for another.
  const suggesting = region(page, "Patterns that call for it");
  await page.goto(roseUrl);
  await expect(suggesting.getByRole("link")).toHaveText(["Bear"]);
  await page.goto(firstUrl);
  await expect(suggesting.getByRole("link")).toContainText(
    "Suggested variant: Rose",
  );
  await suggesting.getByRole("link").click();
  await expect(heading(page, "Bear")).toBeVisible();

  // No bookmark yet: the project opens.
  await page.getByRole("link", { name: "Start a project" }).click();
  await page.getByRole("button", { name: "Start project" }).click();
  await page.getByLabel("Column").selectOption({ label: "In progress" });
  await page.getByRole("button", { name: "Move" }).click();
  await expect(main(page).getByText("In progress · From the")).toBeVisible();
  const project = page.url().replace(/#.*/, "");
  const using = region(page, "Used in projects");
  await page.goto(roseUrl);
  await expect(using.getByRole("link")).toContainText("In progress · 2 skeins");
  // Beside a taller section, Notes takes only its own height.
  const projects = (await using.boundingBox())!;
  const history = (await region(page, "Stock history").boundingBox())!;
  expect(history.y).toBeLessThan(projects.y + projects.height);
  await using.getByRole("link", { name: "Bear" }).click();
  await expect(page).toHaveURL(project);

  // One bookmark: straight to it.
  await region(page, "Body").getByLabel("Row 1 done").check();
  await page.waitForLoadState("networkidle");
  await page.goto(roseUrl);
  await using.getByRole("link", { name: "Bear" }).click();
  await expect(page).toHaveURL(/\/projects\/.+#bookmark-/);

  // Several: a choice of them, or the project itself.
  await region(page, "Head").getByLabel("Row 1 done").check();
  await page.waitForLoadState("networkidle");
  await page.goto(roseUrl);
  await using.getByRole("button", { name: "Bear" }).click();
  const chooser = page.getByRole("dialog", {
    name: "Continue from a bookmark",
  });
  await expect(chooser.getByRole("link")).toHaveText([
    /Bear · BodyAfter row 1/,
    /Bear · HeadAfter row 1/,
    "Open the project",
  ]);
  await chooser.getByRole("link", { name: "Open the project" }).click();
  await expect(page).toHaveURL(project);
});

test("the page has two columns up to 1600px wide, and one on a phone", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  const box = async (name: string) => (await region(page, name).boundingBox())!;

  await page.setViewportSize({ width: 2200, height: 1200 });
  expect((await main(page).boundingBox())!.width).toBe(1600);
  expect((await box("What's left")).x).toBeGreaterThan(
    (await box("Details")).x + (await box("Details")).width,
  );

  await page.setViewportSize({ width: 412, height: 915 });
  const tops: number[] = [];
  for (const name of [
    "What's left",
    "Details",
    "Used in projects",
    "Notes",
    "Stock history",
  ]) {
    tops.push((await box(name)).y);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  expect((await box("Details")).x).toBe((await box("What's left")).x);
});

test("adding and restocking use a wide screen as the Inventory does", async ({
  page,
}) => {
  await newMaker(page);
  await addYarn(page);
  await addVariant(page, {
    name: "Rose",
    color: "#f7a8c8",
    firstName: "Mint",
  });
  await page.setViewportSize({ width: 2200, height: 1200 });

  await page.goto("/inventory/items/new");
  await expect(heading(page, "Add to inventory")).toBeVisible();
  expect((await main(page).boundingBox())!.width).toBe(1600);

  // The list to restock has two columns there.
  await page.goto("/inventory/restock");
  const rows = main(page).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  expect((await main(page).boundingBox())!.width).toBe(1600);
  const [first, second] = [
    (await rows.first().boundingBox())!,
    (await rows.last().boundingBox())!,
  ];
  expect(second.y).toBe(first.y);
  expect(second.x).toBeGreaterThan(first.x);
});
