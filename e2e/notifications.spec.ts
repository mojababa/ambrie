import { expect, test } from "@playwright/test";

import { newMaker } from "./support/account";

test("a low-stock notification names the material and the project it's for", async ({
  page,
}) => {
  await newMaker(page);
  const main = page.getByRole("main");
  await page.goto("/notifications");
  await expect(main).toContainText("All quiet here.");

  // A yarn with 5 skeins on hand, alerting at 3.
  await page.goto("/inventory/items/new");
  await page.getByRole("link", { name: "Yarn" }).click();
  await page.getByLabel("Name").fill("Juniper");
  await page.getByLabel("Counted in").selectOption({ label: "Skeins" });
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page).toHaveURL(/\/inventory\/items\/[0-9a-f-]{36}$/);
  const material = page.url();
  await page.getByRole("button", { name: "Restock" }).click();
  const restock = page.getByRole("dialog");
  await restock.getByLabel(/Quantity/).fill("5");
  await restock.getByLabel(/Total price paid/).fill("900");
  await restock.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("On hand: 5 skeins").first()).toBeVisible();
  const alert = main.locator("form").filter({ hasText: "Alert when" });
  await alert.getByLabel(/Alert when/).fill("3");
  await alert.getByRole("button", { name: "Save" }).click();
  await expect(alert).toContainText("You're alerted at 3 skeins or less.");

  // A cardigan in progress reserves 2 of them.
  await page.goto("/projects/new");
  await page.getByLabel("Name").fill("Cardigan");
  await page.getByRole("button", { name: "Start project" }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}(#.*)?$/);
  await page.getByRole("button", { name: "Add a planned use" }).click();
  const add = page.getByRole("dialog");
  await add.getByLabel("Material").selectOption({ label: "Juniper" });
  await add.getByLabel("Quantity (skeins)").fill("2");
  await add.getByRole("button", { name: "Save" }).click();
  await expect(add).toBeHidden();
  await page.getByLabel("Column").selectOption({ label: "In progress" });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await expect(main).toContainText("Reserved from your stash while");

  await page.goto("/notifications");
  await expect(main.getByRole("listitem")).toContainText(
    "3 skeins left · alert at 3 skeins",
  );
  await main
    .getByRole("button", {
      name: "You may need more Juniper for Cardigan.",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/\/inventory\/variants\/[0-9a-f-]{36}$/);

  // Without a project that needs it, the threshold alone is what it's about.
  await page.goto(material);
  await alert.getByLabel(/Alert when/).fill("9");
  await alert.getByRole("button", { name: "Save" }).click();
  await expect(alert).toContainText("You're alerted at 9 skeins or less.");
  await page.goto("/projects");
  await page.getByRole("link", { name: "Cardigan" }).click();
  await page.getByLabel("Column").selectOption({ label: "Planned" });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await expect(main).toContainText("Reserved from your stash once");
  await page.goto("/notifications");
  await expect(
    main.getByRole("button", {
      name: "You may need more Juniper soon.",
      exact: true,
    }),
  ).toBeVisible();
});
