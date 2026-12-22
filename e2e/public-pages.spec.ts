import { expect, test } from "@playwright/test";

import { expectAmbrieLogo } from "./support/logo";

test("visitor reads about Ambrie and finds the sign-up and log-in links", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Ambrie");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Home for your handmade.",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Ambrie" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Inventory", level: 3 }),
  ).toBeVisible();

  const main = page.getByRole("main");
  await expect(main).toContainText(
    "Ambrie (n.): an old word for a small cupboard where treasured things are kept.",
  );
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

test("a shared link shows Ambrie's preview image, in the page's language", async ({
  page,
  baseURL,
}) => {
  const previewOf = async (path: string) => {
    await page.goto(path);
    const meta = (property: string) =>
      page
        .locator(`meta[property="${property}"]`)
        .getAttribute("content", { timeout: 5_000 });
    return {
      url: (await meta("og:image"))!,
      alt: await meta("og:image:alt"),
      title: await meta("og:title"),
    };
  };

  const landing = await previewOf("/");
  expect(landing.title).toBe("Ambrie");
  expect(landing.alt).toContain("Home for your handmade.");
  // Whoever fetches the link needs the image's full address.
  expect(new URL(landing.url).origin).toBe(new URL(baseURL!).origin);

  // A PNG's header holds its size.
  const response = await page.request.get(landing.url);
  expect(response.headers()["content-type"]).toBe("image/png");
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);

  const privacy = await previewOf("/privacy");
  expect(privacy).toEqual({ ...landing, title: "Privacy Policy · Ambrie" });

  await page
    .getByRole("contentinfo")
    .getByLabel("Language")
    .selectOption("Srpski");
  await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn");
  const serbian = await previewOf("/");
  expect(serbian.alt).toContain("Dom za tvoje rukotvorine.");
  expect(serbian.url).not.toBe(landing.url);
  expect((await page.request.get(serbian.url)).ok()).toBe(true);
});
