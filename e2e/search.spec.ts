import type { Page } from "@playwright/test";
import { apiSend } from "./api";
import { expect, test } from "./fixtures";

interface Named {
  id: number;
  name: string;
}

const box = (page: Page) =>
  page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const panel = (page: Page) => page.getByRole("listbox", { name: "Search results" });

test.describe("search in the top bar (R29)", () => {
  test("finds an organization, a contact and a deal by part of a name in another case", async ({
    page,
  }) => {
    const org = await apiSend<Named>("POST", "/organizations", { name: "Quillfeather Press" });
    await apiSend("POST", "/contacts", { name: "Ada Quillson", organization_id: org.id });
    await apiSend("POST", "/deals", { name: "QUILL reprint run", stage: "new", value: 4_000 });

    await page.goto("/pipeline");
    await box(page).fill("qUiLl");
    const results = panel(page);
    await expect(results.getByRole("option", { name: /^Quillfeather Press/ })).toBeVisible();
    await expect(results.getByRole("option", { name: /^Ada Quillson/ })).toContainText(
      "Quillfeather Press",
    );
    await expect(results.getByRole("option", { name: /^QUILL reprint run/ })).toContainText("New");
  });

  test("opens a result with the mouse, and another with the keyboard", async ({ page }) => {
    const org = await apiSend<Named>("POST", "/organizations", { name: "Larkspur Studio" });
    const deal = await apiSend<Named>("POST", "/deals", {
      name: "Larkspur rebrand",
      stage: "proposal",
      value: 18_000,
      organization_id: org.id,
    });

    await page.goto("/");
    await box(page).fill("larkspur");
    await panel(page)
      .getByRole("option", { name: /^Larkspur rebrand/ })
      .click();
    await expect(page).toHaveURL(`/deals/${deal.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Larkspur rebrand");
    await expect(box(page)).toHaveValue("");

    // `/` moves to the box from anywhere outside a field
    await page.getByRole("heading", { level: 1 }).click();
    await page.keyboard.press("/");
    await expect(box(page)).toBeFocused();
    await page.keyboard.type("LARKSPUR");
    await expect(panel(page).getByRole("option", { name: /^Larkspur Studio/ })).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`/organizations/${org.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Larkspur Studio");
  });

  test("the Search all link opens the table, searched", async ({ page }) => {
    for (let i = 1; i <= 7; i++) {
      await apiSend("POST", "/contacts", { name: `Wrenfield Tester ${i}` });
    }
    await page.goto("/");
    await box(page).fill("wrenfield");
    const all = panel(page).getByRole("option", { name: "Search all contacts for 'wrenfield'" });
    await expect(panel(page).getByRole("option")).toHaveCount(6);
    await all.click();
    await expect(page).toHaveURL("/contacts?q=wrenfield");
    await expect(page.getByRole("searchbox")).toHaveValue("wrenfield");
    await expect(page.getByRole("region", { name: "Contacts" }).locator("tbody tr")).toHaveCount(7);
  });

  test("says when nothing matches", async ({ page }) => {
    await page.goto("/");
    await box(page).fill("zzqqxx");
    await expect(panel(page)).toHaveText("No matches for 'zzqqxx'");
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
  });
});
