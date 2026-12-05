import { apiGet } from "./api";
import { expect, test } from "./fixtures";

test.describe("starting the app (criterion 1, R13, R22)", () => {
  test("opens on the dashboard with the sample data", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales overview");
    await expect(page.getByTestId("summary-line")).toContainText("open deals");
    await expect(page.getByTestId("follow-up").first()).toBeVisible();
    await expect(
      page.getByRole("navigation").getByRole("link", { name: "Dashboard" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("every section in the top bar shows the sample data", async ({ page }) => {
    const [orgs, contacts, deals] = await Promise.all([
      apiGet<unknown[]>("/organizations"),
      apiGet<unknown[]>("/contacts"),
      apiGet<unknown[]>("/deals"),
    ]);
    await page.goto("/");
    const nav = page.getByRole("navigation");

    await nav.getByRole("link", { name: "Pipeline" }).click();
    await expect(page).toHaveURL(/\/pipeline$/);
    await expect(page.getByTestId("deal-card").first()).toBeVisible();

    await nav.getByRole("link", { name: "Deals" }).click();
    await expect(page).toHaveURL(/\/deals$/);
    await expect(page.getByTestId("row-count")).toHaveText(`Showing 1 to 25 of ${deals.length}`);

    await nav.getByRole("link", { name: "Contacts" }).click();
    await expect(page).toHaveURL(/\/contacts$/);
    await expect(page.getByTestId("row-count")).toHaveText(`Showing 1 to 25 of ${contacts.length}`);

    await nav.getByRole("link", { name: "Organizations" }).click();
    await expect(page).toHaveURL(/\/organizations$/);
    await expect(page.getByTestId("row-count")).toHaveText(
      `Showing 1 to ${orgs.length} of ${orgs.length}`,
    );

    await nav.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales overview");
  });

  test("a refresh and the back button keep you on the same page", async ({ page }) => {
    await page.goto("/contacts?q=priya");
    await page.getByRole("region", { name: "Contacts" }).locator("tbody tr").first().click();
    await expect(page).toHaveURL(/\/contacts\/\d+$/);
    const name = await page.getByRole("heading", { level: 1 }).textContent();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name!);

    await page.goBack();
    await expect(page).toHaveURL(/\/contacts\?q=priya$/);
    await expect(page.getByRole("searchbox")).toHaveValue("priya");
    await page.reload();
    await expect(page.getByRole("searchbox")).toHaveValue("priya");

    await page.goForward();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name!);
  });

  test("an unknown address says so, with a way back", async ({ page }) => {
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page
      .getByRole("link", { name: /dashboard/i })
      .last()
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales overview");
  });
});
