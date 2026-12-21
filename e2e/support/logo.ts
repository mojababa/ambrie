import { expect, type Locator } from "@playwright/test";

/**
 * Checks that `logo` is the Ambrie lockup as the design system's Logo
 * guideline draws it: the mark, then "mbrie" set in Outfit 600 with its
 * baseline on the bottom of the mark, announced as "Ambrie".
 */
export async function expectAmbrieLogo(logo: Locator) {
  await expect(logo).toHaveAccessibleName("Ambrie");

  const mark = logo.locator("svg");
  const word = logo.getByText("mbrie", { exact: true });
  await expect(mark).toBeVisible();
  await expect(word).toBeVisible();
  await expect(word).toHaveCSS("font-weight", "600");
  expect(await word.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(
    /^["']?Outfit\b/,
  );

  // An empty inline-block sits with its bottom edge on the line's baseline.
  const baseline = await word.evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.display = "inline-block";
    el.append(probe);
    const bottom = probe.getBoundingClientRect().bottom;
    probe.remove();
    return bottom;
  });
  const markBox = (await mark.boundingBox())!;
  expect(Math.abs(markBox.y + markBox.height - baseline)).toBeLessThan(1);
  // The word follows the mark closely, with no gap the size of a space.
  const wordBox = (await word.boundingBox())!;
  const space = wordBox.x - (markBox.x + markBox.width);
  expect(space).toBeGreaterThanOrEqual(0);
  expect(space).toBeLessThan(3);
}
