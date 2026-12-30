import { expect, test, type Page } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

/** The page ground the theme paints: cream in light, night in dark. */
const ground = { light: "rgb(251, 243, 241)", dark: "rgb(28, 26, 34)" };

async function expectTheme(page: Page, theme: "light" | "dark") {
  const html = page.locator("html");
  if (theme === "dark") await expect(html).toHaveClass(/\bdark\b/);
  else await expect(html).not.toHaveClass(/\bdark\b/);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    ground[theme],
  );
}

test("visitor switches the public pages to Dark and back to Device setting", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const theme = footer.getByLabel("Theme");

  // With nothing chosen, the pages follow the device, as it changes.
  await expect(theme).toHaveValue("system");
  await expectTheme(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectTheme(page, "light");

  await theme.selectOption("Dark");
  await expectTheme(page, "dark");

  // Kept on this device, and in place before the page is first painted.
  await footer.getByRole("link", { name: "Privacy Policy" }).click();
  await expectTheme(page, "dark");
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("body");
  expect(
    await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    ),
  ).toBe(true);
  await expect(footer.getByLabel("Theme")).toHaveValue("dark");

  await footer.getByLabel("Theme").selectOption("Device setting");
  await expectTheme(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme(page, "dark");
});

test("maker switches the theme in settings, and it survives a reload", async ({
  page,
}) => {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
  await page.emulateMedia({ colorScheme: "light" });

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Settings" })
    .click();
  const theme = page.getByLabel("Theme");
  await expect(theme).toHaveAccessibleDescription(
    "Kept on this device only, so your phone can stay dark while your laptop stays light.",
  );
  await theme.selectOption("Dark");
  await expectTheme(page, "dark");

  await page.reload();
  await expectTheme(page, "dark");
  await expect(page.getByLabel("Theme")).toHaveValue("dark");

  // The whole app, not only settings.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Home" })
    .click();
  await expectTheme(page, "dark");

  await page.goto("/settings");
  // It shows the choice once the page is ready to take another.
  await expect(page.getByLabel("Theme")).toHaveValue("dark");
  await page.getByLabel("Theme").selectOption("Light");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expectTheme(page, "light");
});
