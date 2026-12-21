import { expect, test } from "@playwright/test";

import { expectAmbrieLogo } from "./support/logo";

test("visitor reads about Ambrie and finds the sign-up and log-in links", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Ambrie");
  await expect(
    page.getByRole("heading", { level: 1, name: "Ambrie" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Inventory", level: 3 }),
  ).toBeVisible();

  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Sign up" })).toHaveAttribute(
    "href",
    "/signup",
  );
  await expect(main.getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/login",
  );
});

test("the public header carries the Ambrie logo", async ({ page }) => {
  await page.goto("/privacy");

  await expectAmbrieLogo(
    page.getByRole("banner").getByRole("link", { name: "Ambrie" }),
  );
});

test("visitor goes from the landing page to the Privacy Policy and Terms of Service", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");

  await footer.getByRole("link", { name: "Privacy Policy" }).click();
  await expect(page).toHaveURL("/privacy");
  await expect(page).toHaveTitle("Privacy Policy · Ambrie");
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy Policy" }),
  ).toBeVisible();

  await page.getByRole("banner").getByRole("link", { name: "Ambrie" }).click();
  await expect(page).toHaveURL("/");

  await footer.getByRole("link", { name: "Terms of Service" }).click();
  await expect(page).toHaveURL("/terms");
  await expect(page).toHaveTitle("Terms of Service · Ambrie");
  await expect(
    page.getByRole("heading", { level: 1, name: "Terms of Service" }),
  ).toBeVisible();
});
