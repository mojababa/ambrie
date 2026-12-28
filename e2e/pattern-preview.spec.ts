import { expect, test, type Page } from "@playwright/test";

import { pdfFile } from "./support/files";
import { addPart, editPattern, region, startPattern } from "./support/patterns";

// A pattern's page: what's written on the left, everything about it beside.

const main = (page: Page) => page.getByRole("main");

const backToPattern = (page: Page) =>
  main(page).getByRole("link", { name: "Back to the pattern" }).click();

/** Fills in the pattern's links (without https://) on its edit page, and saves them. */
async function saveLinks(page: Page, links: { url: string; label: string }[]) {
  const addresses = main(page).getByRole("textbox", { name: "Web address" });
  for (const [index, { url, label }] of links.entries()) {
    if ((await addresses.count()) <= index) {
      await main(page).getByRole("button", { name: "Add link" }).click();
    }
    await addresses.nth(index).fill(url);
    await main(page)
      .getByRole("textbox", { name: "Label (optional)" })
      .nth(index)
      .fill(label);
  }
  await main(page).getByRole("button", { name: "Save links" }).click();
  // Saved: their addresses are completed.
  for (const [index, { url }] of links.entries()) {
    await expect(addresses.nth(index)).toHaveValue(`https://${url}`);
  }
}

test("a pattern that isn't written here opens where it is", async ({
  page,
}) => {
  await startPattern(page);
  await backToPattern(page);
  await expect(main(page)).toContainText("Nothing written yet.");

  // A link, until there's a PDF.
  await editPattern(page);
  await saveLinks(page, [{ url: "example.com/bunny", label: "Bunny blog" }]);
  await backToPattern(page);
  await expect(
    main(page).getByRole("heading", { name: "Bunny blog" }),
  ).toBeVisible();
  const openLink = main(page).getByRole("link", { name: "Open the link" });
  await expect(openLink).toHaveAttribute("href", "https://example.com/bunny");
  await expect(openLink).toHaveAttribute("target", "_blank");

  await editPattern(page);
  await page
    .getByLabel("Add PDFs or pictures")
    .setInputFiles([pdfFile("Bunny chart.pdf", "Round 1: 6 sc in MR")]);
  await expect(
    page.getByRole("group", { name: "Bunny chart.pdf: actions" }),
  ).toBeVisible();
  await backToPattern(page);
  await expect(openLink).toHaveCount(0);
  const openPdf = main(page).getByRole("link", { name: "Open the PDF" });
  await openPdf.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Bunny chart.pdf" }),
  ).toBeVisible();
  await backToPattern(page);

  // Once something is written, that's what the page shows. A part without
  // rows isn't something yet.
  await editPattern(page);
  await addPart(page, "Head");
  await backToPattern(page);
  await expect(openPdf).toBeVisible();
  await editPattern(page);
  const head = region(page, "Head");
  await head.getByLabel("Instruction").fill("6 sc in MR");
  await head.getByRole("button", { name: "Add row" }).click();
  await expect(head.getByLabel("Instruction")).toHaveValue("");
  await backToPattern(page);
  await expect(region(page, "Parts")).toContainText("6 sc in MR");
  await expect(openPdf).toHaveCount(0);
});

test("a video plays at the top of the column beside the pattern", async ({
  page,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "A video" }),
  );
  await startPattern(page);
  await saveLinks(page, [
    { url: "youtu.be/dQw4w9WgXcQ", label: "Ears, step by step" },
    { url: "example.com/bunny", label: "Bunny blog" },
  ]);
  await backToPattern(page);

  const beside = page.getByRole("complementary", {
    name: "About this pattern",
  });
  const watch = beside.getByRole("button", { name: "Watch beside" });
  await expect(watch).toHaveCount(1);
  await watch.focus();
  await page.keyboard.press("Enter");
  const video = beside.getByRole("region", { name: "Ears, step by step" });
  await expect(video.locator("iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  );
  const top = async (name: string) =>
    (await region(page, name).boundingBox())!.y;
  expect(await top("Ears, step by step")).toBeLessThan(
    await top("Files and links"),
  );

  // Closing it leads back to its button.
  await video.getByRole("button", { name: "Close video" }).click();
  await expect(video).toHaveCount(0);
  await expect(watch).toBeFocused();

  // A phone has no beside: the links are there, in one column.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(watch).toBeHidden();
  await expect(
    beside.getByRole("link", { name: /^Ears, step by step/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("the projects made from a pattern are listed with it, and open", async ({
  page,
}) => {
  await startPattern(page);
  await backToPattern(page);
  const made = region(page, "Made from this");
  await expect(made).toContainText("Nothing yet.");
  const pattern = page.url();

  await main(page).getByRole("link", { name: "Start a project" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Bunny for Mila");
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(
    main(page).getByRole("heading", { level: 1, name: "Bunny for Mila" }),
  ).toBeVisible();
  const project = page.url();

  await page.goto(pattern);
  await expect(made.getByRole("listitem")).toHaveText(
    /Bunny for Mila.*Wishlist/,
  );
  await made.getByRole("link", { name: /Bunny for Mila/ }).click();
  await expect(page).toHaveURL(project);

  // An archived pattern keeps them, but doesn't start another.
  await page.goto(`${pattern}/edit`);
  await main(page).getByRole("button", { name: "Archive" }).click();
  await expect(page).toHaveURL(pattern);
  await expect(main(page)).toContainText("This pattern is archived.");
  await expect(made.getByRole("listitem")).toHaveCount(1);
  await expect(
    main(page).getByRole("link", { name: "Start a project" }),
  ).toHaveCount(0);
});
