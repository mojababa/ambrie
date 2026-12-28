import { expect, test, type Page } from "@playwright/test";

import { newMaker } from "./support/account";
import {
  addPart,
  editPattern,
  region,
  sectionButton,
} from "./support/patterns";

// The edit page asks before it's left with something typed and not saved.

/** A new pattern's edit page. */
async function newPattern(page: Page) {
  await newMaker(page);
  await page.goto("/patterns/new");
  await page.getByLabel("Name").fill("Sleepy bunny");
  await page.getByRole("button", { name: "Add pattern" }).click();
  await editPattern(page);
}

const editUrl = /\/patterns\/[0-9a-f-]{36}\/edit/;
const patternUrl = /\/patterns\/[0-9a-f-]{36}$/;

const question = (page: Page) =>
  page.getByRole("dialog", { name: "Leave without saving?" });
const answer = (page: Page, name: "Stay" | "Leave") =>
  question(page).getByRole("button", { name, exact: true });

const patternsLink = (page: Page) =>
  page.getByRole("navigation").getByRole("link", { name: "Patterns" });
const gauge = (page: Page) =>
  region(page, "Gauge").getByRole("textbox", { name: "Gauge" });
const notes = (page: Page) => page.getByRole("textbox", { name: "Notes" });

/** Goes back without waiting for a page: the question may hold it. */
const back = (page: Page) => page.evaluate(() => history.back());

test("a link asks before it leaves text that isn't saved", async ({ page }) => {
  await newPattern(page);
  // Typed in a section that isn't open any more.
  await sectionButton(page, "Gauge").click();
  await gauge(page).fill("22 sc × 24 rounds\n= 10 cm");
  await sectionButton(page, "Parts").click();
  await patternsLink(page).click();

  // It says what's at stake, and is answered by keyboard, first to stay.
  await expect(question(page)).toHaveAccessibleDescription(
    "Some of what you typed isn't saved yet. If you leave now, it's lost.",
  );
  await expect(answer(page, "Stay")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(question(page)).toBeHidden();
  await expect(patternsLink(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(question(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question(page)).toBeHidden();
  await expect(page).toHaveURL(editUrl);
  await sectionButton(page, "Gauge").click();
  await expect(gauge(page)).toHaveValue("22 sc × 24 rounds\n= 10 cm");

  // Leaving drops it.
  await patternsLink(page).click();
  await answer(page, "Leave").click();
  await expect(page).toHaveURL("/patterns");
  await expect(question(page)).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(editUrl);
  await expect(gauge(page)).toHaveValue("");
  await patternsLink(page).click();
  await expect(page).toHaveURL("/patterns");
});

test("Back asks too, but not between sections", async ({ page }) => {
  await newPattern(page);
  await sectionButton(page, "Finishing").click();
  await notes(page).fill("Floppy ears.");
  await page.goBack();
  await expect(region(page, "Parts")).toBeVisible();
  await expect(question(page)).toBeHidden();

  await back(page);
  await expect(question(page)).toBeVisible();
  await expect(page).toHaveURL(editUrl);
  await answer(page, "Stay").click();
  await expect(question(page)).toBeHidden();
  await expect(notes(page)).toHaveValue("Floppy ears.");

  await back(page);
  await answer(page, "Leave").click();
  await expect(page).toHaveURL(patternUrl);
  await expect(question(page)).toBeHidden();
  await page.goForward();
  await expect(page).toHaveURL(editUrl);
  await expect(notes(page)).toHaveValue("");
});

test("closing the tab or reloading asks, in the browser's own words", async ({
  page,
}) => {
  await newPattern(page);
  const asked: string[] = [];
  let stay = true;
  page.on("dialog", async (dialog) => {
    asked.push(dialog.type());
    await (stay ? dialog.dismiss() : dialog.accept());
  });

  // Nothing typed, nothing asked.
  await notes(page).click();
  await page.reload();
  await expect(notes(page)).toBeVisible();
  expect(asked).toEqual([]);

  await notes(page).click();
  await notes(page).fill("Floppy ears.");
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => asked).toEqual(["beforeunload"]);
  await expect(notes(page)).toHaveValue("Floppy ears.");

  stay = false;
  await page.reload();
  await expect(notes(page)).toHaveValue("");
  expect(asked).toEqual(["beforeunload", "beforeunload"]);
});

test("only what a save hasn't kept is asked about", async ({ page }) => {
  await newPattern(page);
  const main = page.getByRole("main");
  const address = main.getByRole("textbox", { name: "Web address" });
  const saveLinks = main.getByRole("button", { name: "Save links" });
  const tuckedAway = page
    .getByRole("status")
    .filter({ hasText: "Tucked away." });
  const asks = async () => {
    await patternsLink(page).click();
    await answer(page, "Stay").click();
    await expect(question(page)).toBeHidden();
    await expect(page).toHaveURL(editUrl);
  };

  // Something else saved doesn't save it.
  await notes(page).fill("Floppy ears.\n\nBlue eyes.");
  await addPart(page, "Head");
  await expect(notes(page)).toHaveValue("Floppy ears.\n\nBlue eyes.");
  await asks();
  // Nor does a save that fails.
  await page.route("**/patterns/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await main.getByRole("button", { name: "Save notes" }).click();
  await expect(main.getByRole("alert")).toBeVisible();
  await asks();
  await page.unroute("**/patterns/**");
  await main.getByRole("button", { name: "Save notes" }).click();
  await expect(tuckedAway).toBeVisible();

  // Nor one that's refused.
  await address.fill("nope");
  await saveLinks.click();
  await expect(address).toHaveAttribute("aria-invalid", "true");
  await asks();
  await address.fill("example.com/bunny");
  await saveLinks.click();
  await expect(address).toHaveValue("https://example.com/bunny");

  // Changed back to what's saved, it's no change.
  await address.fill("example.com/bear");
  await asks();
  await address.fill("https://example.com/bunny");
  await patternsLink(page).click();
  await expect(page).toHaveURL("/patterns");
});

test("archiving and logging out ask before they leave", async ({ page }) => {
  await newPattern(page);
  await notes(page).fill("Floppy ears.");
  await page.getByRole("button", { name: "Log out" }).click();
  await answer(page, "Stay").click();
  await page.getByRole("button", { name: "Archive" }).click();
  await answer(page, "Stay").click();
  await expect(page).toHaveURL(editUrl);
  await expect(notes(page)).toHaveValue("Floppy ears.");

  // When it fails, the text is still there, and so is the question.
  await page.route("**/patterns/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await page.getByRole("button", { name: "Archive" }).click();
  await answer(page, "Leave").click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await patternsLink(page).click();
  await answer(page, "Stay").click();
  await expect(notes(page)).toHaveValue("Floppy ears.");
  await page.unroute("**/patterns/**");

  await page.getByRole("button", { name: "Archive" }).click();
  await answer(page, "Leave").click();
  await expect(page).toHaveURL(patternUrl);
  await expect(page.getByText("This pattern is archived.")).toBeVisible();
});
