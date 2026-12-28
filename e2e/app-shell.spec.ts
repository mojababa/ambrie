import { expect, test, type Locator, type Page } from "@playwright/test";

import { signUp, verifyEmail } from "./support/account";
import { newEmailAddress } from "./support/mailbox";

/** The design system's colours, as the browser computes them. */
const colour = {
  rose: "rgb(247, 168, 200)",
  lemon: "rgb(255, 212, 92)",
  mint: "rgb(111, 211, 160)",
  lavender: "rgb(201, 167, 240)",
  periwinkle: "rgb(163, 180, 242)",
  onAccent: "rgb(28, 26, 34)",
  sidebar: { light: "rgb(245, 232, 236)", dark: "rgb(22, 20, 27)" },
  ink: { light: "rgb(28, 26, 34)", dark: "rgb(251, 243, 241)" },
};

/** Each section's duotone dot; Settings is a utility icon, with none. */
const sectionDots = {
  Home: colour.lemon,
  Inventory: colour.rose,
  Patterns: colour.mint,
  Projects: colour.lavender,
  Offers: colour.periwinkle,
  Finances: colour.lemon,
  Settings: null,
};

const mainNav = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function signUpAndVerify(page: Page) {
  const email = newEmailAddress();
  await signUp(page, email);
  await verifyEmail(page, email);
}

/** Checks `link` is the current section: marked for assistive tech, in rose. */
async function expectCurrent(link: Locator) {
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(link).toHaveCSS("background-color", colour.rose);
  await expect(link).toHaveCSS("color", colour.onAccent);
}

test.describe("on a desktop", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test("the sidebar marks the current section in rose, in light and dark", async ({
    page,
  }) => {
    await signUpAndVerify(page);
    await page.emulateMedia({ colorScheme: "light" });
    await mainNav(page).getByRole("link", { name: "Inventory" }).click();

    const sidebar = page.getByRole("complementary");
    expect((await sidebar.boundingBox())!.width).toBe(232);
    await expect(sidebar).toHaveCSS("background-color", colour.sidebar.light);

    const inventory = mainNav(page).getByRole("link", { name: "Inventory" });
    await expectCurrent(inventory);
    await expect(inventory).toHaveCSS("font-weight", "500");
    await expect(inventory).toHaveCSS("border-radius", "10px");
    expect((await inventory.boundingBox())!.height).toBe(44);

    const patterns = mainNav(page).getByRole("link", { name: "Patterns" });
    await expect(patterns).not.toHaveAttribute("aria-current");
    await expect(patterns).toHaveCSS("color", colour.ink.light);
    await expect(patterns).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(sidebar).toHaveCSS("background-color", colour.sidebar.dark);
    await expectCurrent(inventory);
    await expect(patterns).toHaveCSS("color", colour.ink.dark);

    // A page deeper in the section still marks it.
    await page.goto("/inventory/categories");
    await expectCurrent(inventory);
  });

  test("each section has its duotone icon", async ({ page }) => {
    await signUpAndVerify(page);

    for (const [section, dot] of Object.entries(sectionDots)) {
      const link = mainNav(page).getByRole("link", { name: section });
      const icon = link.locator("svg");
      await expect(icon).toHaveAttribute("stroke", "currentColor");
      await expect(icon).toHaveAttribute("stroke-width", "1.8");
      await expect(icon).toHaveCSS("width", "18px");
      const dots = icon.locator("circle[cx='14.5'][cy='10'][r='7']");
      if (dot) await expect(dots).toHaveCSS("fill", dot);
      else await expect(dots).toHaveCount(0);
    }
  });

  test("other icons are Lucide's, at a 1.8 stroke", async ({ page }) => {
    await signUpAndVerify(page);
    const bell = page
      .getByRole("complementary")
      .getByRole("link", { name: "Notifications" })
      .locator("svg");
    await expect(bell).toHaveClass(/\blucide\b/);
    await expect(bell).toHaveAttribute("stroke-width", "1.8");
  });

  test("the main column stops at 1600px", async ({ page }) => {
    await page.setViewportSize({ width: 2200, height: 1200 });
    await signUpAndVerify(page);
    // Patterns' page sets no width of its own.
    await mainNav(page).getByRole("link", { name: "Patterns" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Patterns" }),
    ).toBeVisible();

    // 232px sidebar, then the 56px most a side's padding grows to.
    const main = (await page.getByRole("main").boundingBox())!;
    expect(main).toMatchObject({ x: 232 + 56, y: 40, width: 1600 });
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });

  test("the tab bar marks the current section in rose", async ({ page }) => {
    await signUpAndVerify(page);
    await page.emulateMedia({ colorScheme: "dark" });

    const tabs = mainNav(page);
    await tabs.getByRole("link", { name: "Patterns" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Patterns" }),
    ).toBeVisible();
    await expectCurrent(tabs.getByRole("link", { name: "Patterns" }));
    await expect(
      tabs.getByRole("link", { name: "Home" }).locator("svg circle"),
    ).toHaveCSS("fill", colour.lemon);
    await expect(tabs).toHaveCSS("background-color", colour.sidebar.dark);
    await expect(page.getByRole("banner")).toHaveCSS(
      "background-color",
      colour.sidebar.dark,
    );
  });
});
