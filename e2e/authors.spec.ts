import type { Page } from "@playwright/test";
import { apiGet, apiSend } from "./api";
import { TEST_USER } from "./env";
import { expect, test } from "./fixtures";

interface Named {
  id: number;
  name: string;
}

const ADDED_BY_TEST_USER = new RegExp(`^Added by ${TEST_USER.name} on \\d+ \\w{3}$`);
const authors = (page: Page) => page.getByTestId("authors");
const entry = (page: Page, text: string) =>
  page.getByTestId("timeline-entry").filter({ hasText: text });

test.describe("who added it (R26)", () => {
  // First, before the other tests add entries of their own.
  test("the sample data says Sample data, and so does the dashboard", async ({ page }) => {
    const [org] = await apiGet<Named[]>("/organizations");
    await page.goto(`/organizations/${org.id}`);
    await expect(authors(page)).toContainText("Added by Sample data on");
    await expect(page.getByTestId("timeline-entry").first()).toContainText("· Sample data");

    await page.goto("/");
    await expect(page.getByTestId("recent-entry").first()).toContainText("Sample data");
  });

  test("a new organization says the test user added it", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("button", { name: "New organization" }).click();
    const dialog = page.getByRole("dialog", { name: "New organization" });
    await dialog.getByLabel("Name").fill("Bluewater Shipping");
    await dialog.getByRole("button", { name: "Add organization" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("link", { name: "Bluewater Shipping" }).click();
    await expect(authors(page)).toHaveText(ADDED_BY_TEST_USER);
  });

  test("a new contact and deal say the test user added them", async ({ page }) => {
    const contact = await apiSend<Named>("POST", "/contacts", { name: "Zara Quinn" });
    await page.goto(`/contacts/${contact.id}`);
    await expect(authors(page)).toHaveText(ADDED_BY_TEST_USER);

    const deal = await apiSend<Named>("POST", "/deals", {
      name: "Harbor kiosk pilot",
      stage: "new",
      value: 9_000,
    });
    await page.goto(`/deals/${deal.id}`);
    await expect(authors(page)).toHaveText(ADDED_BY_TEST_USER);
    await expect(entry(page, "Created at New")).toContainText(`· ${TEST_USER.name}`);
  });

  test("a logged activity, and a card moved on the board, show the test user", async ({ page }) => {
    const deal = await apiSend<Named>("POST", "/deals", {
      name: "Quayside upgrade",
      stage: "new",
      value: 12_000,
    });
    await page.goto(`/deals/${deal.id}`);
    const box = page.getByRole("region", { name: "Log activity" });
    await box.getByLabel("Description").fill("Asked for a site visit");
    await box.getByRole("button", { name: "Log activity" }).click();
    await expect(entry(page, "Asked for a site visit")).toContainText(`· ${TEST_USER.name}`);

    await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).click();
    const card = page.getByTestId("deal-card").filter({ hasText: deal.name });
    const saved = page.waitForResponse((r) => r.url().endsWith(`/deals/${deal.id}/move`));
    await card.focus();
    await page.keyboard.press("Space");
    await expect(page.locator(".deal-card.placeholder")).toHaveCount(1);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    await saved;

    await page.goto(`/deals/${deal.id}`);
    await expect(entry(page, "Moved from New to Qualified")).toContainText(`· ${TEST_USER.name}`);
    await expect(authors(page)).toContainText(`Last changed by ${TEST_USER.name}`);
  });

  test("the dashboard's recent activity says who added each entry", async ({ page }) => {
    const [deal] = await apiGet<Named[]>("/deals");
    await apiSend("POST", "/activities", {
      type: "call",
      description: "Checked in on the rollout",
      deal_id: deal.id,
    });
    await page.goto("/");
    const recent = page
      .getByTestId("recent-entry")
      .filter({ hasText: "Checked in on the rollout" });
    await expect(recent).toContainText(`${deal.name} · ${TEST_USER.name} ·`);
  });
});
