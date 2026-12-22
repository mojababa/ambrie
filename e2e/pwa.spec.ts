import { createHash } from "node:crypto";

import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * SHA-256 of the Ambrie design system's own icon files (its "App icon" asset
 * group), so a redrawn or stale icon fails here.
 */
const designSystemIcons = {
  appIcon192:
    "7872a365f541b778e36b22560e34526a90382984aac00b3ddefd8e32edc1a20f",
  appIcon512:
    "9d281ff6ba9af00eca3687065cd2d96098ab60d4ffaf318707fdad7bc760596d",
  appleTouchIcon:
    "c51a62e733d1fa9bdb69af9a769758459265d602cedcb8711b741dd58f0bd7f4",
  faviconSvg:
    "593582f6ec25627565caae1a2725ef32bd51a60e7ec7da619b85629eaf1a44d0",
  faviconIco:
    "b2715c82d372d0e8e3cd0eeca21c63c55eab7a5e9c8bde9b995dce02644e82ab",
};

async function fetchSha256(request: APIRequestContext, url: string) {
  const bytes = await (await request.get(url)).body();
  return createHash("sha256").update(bytes).digest("hex");
}

test("browser and installed app wear Ambrie's icons and colours", async ({
  page,
  request,
}) => {
  await page.goto("/");

  const manifestHref = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  const manifest = await (await request.get(manifestHref!)).json();
  expect(manifest.theme_color).toBe("#EC4F9C");
  expect(manifest.background_color).toBe("#FBF3F1");

  const iconHashes = await Promise.all(
    manifest.icons.map(
      async (icon: { src: string; sizes: string; purpose: string }) => ({
        sizes: icon.sizes,
        purpose: icon.purpose,
        sha256: await fetchSha256(request, icon.src),
      }),
    ),
  );
  expect(iconHashes).toEqual([
    {
      sizes: "192x192",
      purpose: "any maskable",
      sha256: designSystemIcons.appIcon192,
    },
    {
      sizes: "512x512",
      purpose: "any maskable",
      sha256: designSystemIcons.appIcon512,
    },
  ]);

  const linkedFileSha256 = async (selector: string) => {
    const href = await page.locator(selector).getAttribute("href");
    expect(href, selector).toBeTruthy();
    return fetchSha256(request, href!);
  };
  expect(await linkedFileSha256('link[rel="icon"][type="image/svg+xml"]')).toBe(
    designSystemIcons.faviconSvg,
  );
  expect(await linkedFileSha256('link[rel="icon"][href^="/favicon.ico"]')).toBe(
    designSystemIcons.faviconIco,
  );
  expect(await linkedFileSha256('link[rel="apple-touch-icon"]')).toBe(
    designSystemIcons.appleTouchIcon,
  );
});

test("browser reports Ambrie as installable", async ({ page, request }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);

  const manifestHref = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  expect(manifestHref).toBeTruthy();
  const manifest = await (await request.get(manifestHref!)).json();
  expect(manifest).toMatchObject({
    name: "Ambrie",
    short_name: "Ambrie",
    description: "Home for your handmade.",
    start_url: "/",
    display: "standalone",
  });

  const themeColor = await page
    .locator('meta[name="theme-color"]')
    .getAttribute("content");
  expect(themeColor).toBe(manifest.theme_color);

  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.ok(), icon.src).toBe(true);
    expect(response.headers()["content-type"]).toBe(icon.type);
  }

  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send(
    "Page.getInstallabilityErrors",
  );
  expect(installabilityErrors).toEqual([]);
});

test("app shell is served by the service worker when offline", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  // In the dark theme, whose pattern the page above had no need to load.
  await page.emulateMedia({ colorScheme: "dark" });

  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { level: 1, name: "You're offline" }),
  ).toBeVisible();
  // The pattern behind it comes along.
  const patternLoads = await page.getByRole("main").evaluate(async (main) => {
    const url = /url\("(.+?)"\)/.exec(getComputedStyle(main).backgroundImage);
    if (!url) return false;
    const image = new Image();
    image.src = url[1];
    return image.decode().then(
      () => true,
      () => false,
    );
  });
  expect(patternLoads).toBe(true);

  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy Policy" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/privacy");
});

test("a new build replaces the previous build's cached app shell", async ({
  page,
}) => {
  const activeWorkerUrl = () =>
    page.evaluate(
      async () =>
        (await navigator.serviceWorker.getRegistration())?.active?.scriptURL,
    );
  const cacheNames = () => page.evaluate(() => caches.keys());

  // A returning visitor whose browser still runs the worker of an earlier build.
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await navigator.serviceWorker.register("/sw.js?v=previous-build", {
      scope: "/",
      updateViaCache: "none",
    });
  });
  await expect.poll(activeWorkerUrl).toContain("v=previous-build");
  await expect.poll(cacheNames).toContain("ambrie-shell-previous-build");
  // Builds from before the app was renamed used another cache name prefix.
  await page.evaluate(() => caches.open("former-name-shell-older-build"));

  // Visiting the current build installs its worker, which drops the old caches.
  await page.reload();
  await expect.poll(activeWorkerUrl).not.toContain("v=previous-build");
  const version = new URL((await activeWorkerUrl())!).searchParams.get("v");
  expect(version).toBeTruthy();
  // The new worker reports as active while it is still clearing old caches.
  await expect
    .poll(async () =>
      (await cacheNames()).filter((name) => !name.startsWith("ambrie-assets-")),
    )
    .toEqual([`ambrie-shell-${version}`]);
});
