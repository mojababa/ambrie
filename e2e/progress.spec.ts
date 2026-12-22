import { expect, test, type Page, type Request } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

const region = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

/** Adds a row to the pattern part `part` through its add-row form. */
async function addRow(page: Page, part: string, instruction: string) {
  const section = region(page, part);
  await section.getByLabel("Instruction").fill(instruction);
  await section.getByRole("button", { name: "Add row" }).click();
  await expect(section.getByLabel("Instruction")).toHaveValue("");
}

/**
 * Makes `count` changes through `change` and waits until each is saved. They
 * show before that, and a reload would drop those still on their way. They
 * are counted because Next.js sends them one at a time, so the network can
 * be idle between two of them.
 */
async function saved(page: Page, count: number, change: () => Promise<void>) {
  const sent = new Set<Request>();
  let answered = 0;
  const onSent = (request: Request) => {
    if (request.headers()["next-action"]) sent.add(request);
  };
  const onAnswered = (request: Request) => {
    if (sent.has(request)) answered++;
  };
  page.on("request", onSent);
  page.on("requestfinished", onAnswered);
  await change();
  await expect.poll(() => answered, "changes saved").toBe(count);
  page.off("request", onSent);
  page.off("requestfinished", onAnswered);
}

test("maker follows a pattern row by row with bookmarks and ticks", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
  const main = page.getByRole("main");

  // A bear: a Body of two rows and an Arm made twice.
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Bear");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await page.getByRole("link", { name: "Write instructions" }).click();
  const addPart = region(page, "Add part");
  await addPart.getByLabel("Part name").fill("Body");
  await addPart.getByRole("button", { name: "Add part" }).click();
  await expect(region(page, "Body")).toBeVisible();
  await addPart.getByLabel("Part name").fill("Arm");
  await addPart.getByLabel("How many to make").fill("2");
  await addPart.getByRole("button", { name: "Add part" }).click();
  await expect(region(page, "Arm")).toBeVisible();
  await addRow(page, "Body", "6 sc in MR");
  await addRow(page, "Body", "inc x6");
  await addRow(page, "Arm", "5 sc in MR");

  await page.goto("/patterns");
  await page.getByRole("link", { name: "Bear" }).click();
  await page.getByRole("link", { name: "Start a project" }).click();
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(main.getByText("0 of 3 parts done · 0 of 4 rows")).toBeVisible();

  // Stop mid-row: tap the third increase of the Body's second row.
  const body = region(page, "Body");
  const third = body.getByRole("button", {
    name: "Bookmark stitch 3 of row 2: inc",
  });
  await saved(page, 1, () => third.click());
  await expect(third).toHaveAttribute("aria-current", "step");
  await expect(body.getByLabel("Row 1 done")).toBeChecked();
  await expect(body.getByLabel("Row 2 done")).not.toBeChecked();
  await expect(body).toContainText("In progress");
  await expect(region(page, "Arm #1")).toContainText("Not started");
  await page.reload();
  await expect(third).toHaveAttribute("aria-current", "step");
  await expect(main.getByText("0 of 3 parts done · 1 of 4 rows")).toBeVisible();

  // Finish the Body by ticking its last row; an arm in any order.
  await saved(page, 2, async () => {
    await body.getByLabel("Row 2 done").check();
    await expect(body).toContainText("Finished");
    await region(page, "Arm #2").getByLabel("Row 1 done").check();
  });
  await expect(region(page, "Arm #2")).toContainText("Finished");
  await expect(main.getByText("2 of 3 parts done · 3 of 4 rows")).toBeVisible();

  // Untick a row of the done Body: it reopens.
  await page.reload();
  await body.getByText("Show rows").click();
  await saved(page, 1, () => body.getByLabel("Row 2 done").uncheck());
  await expect(body).toContainText("In progress");
  await expect(body.getByLabel("Row 1 done")).toBeChecked();
  await page.reload();
  await expect(main.getByText("1 of 3 parts done · 2 of 4 rows")).toBeVisible();

  // The board's card is at the row after the one ticked.
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(region(page, "Wishlist").getByRole("listitem")).toContainText(
    "Body, row 2 of 2",
  );
});

test("maker counts rows of a project without written rows", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);

  await page.goto("/projects/new");
  await page.getByLabel("Name").fill("Granny square blanket");
  await page.getByRole("button", { name: "Start project" }).click();

  const counter = region(page, "Row counter");
  await expect(counter).toContainText("0 rows worked");
  await saved(page, 3, async () => {
    await counter.getByRole("button", { name: "Count a row" }).click();
    await counter.getByRole("button", { name: "Count a row" }).click();
    await counter.getByRole("button", { name: "Take a row back" }).click();
  });
  await expect(counter).toContainText("1 row worked");
  await page.reload();
  await expect(counter).toContainText("1 row worked");

  // Its card on the board says so too, and when.
  await page.getByRole("link", { name: "All projects" }).click();
  const card = region(page, "Wishlist").getByRole("listitem");
  await expect(card).toContainText("1 row worked");
  await expect(card).toContainText("Worked on today");

  // Months later it's welcome back, once it's a work in progress.
  const welcome = "Still here whenever you want to pick it up.";
  await page.clock.setFixedTime(Date.now() + 90 * 24 * 60 * 60 * 1000);
  await page.reload();
  await expect(card).toContainText("Worked on");
  await expect(card).not.toContainText(welcome);
  await card.getByRole("link").click();
  await page.getByLabel("Column").selectOption({ label: "In progress" });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(region(page, "In progress").getByRole("listitem")).toContainText(
    welcome,
  );
});
