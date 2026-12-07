import { readFileSync } from "node:fs";
import path from "node:path";
import { apiGet } from "./api";
import { API_URL, REPO_ROOT, TEST_USER } from "./env";
import { allowConsoleError, expect, test } from "./fixtures";
import { signInOnScreen } from "./signIn";

const PAGES = [
  "/",
  "/pipeline",
  "/deals",
  "/contacts",
  "/organizations",
  "/deals/1",
  "/contacts/1",
  "/organizations/1",
];

/** Every API route, from the saved description the backend's own test keeps up to date. */
function apiRoutes(): { method: string; path: string }[] {
  const file = path.join(REPO_ROOT, "frontend", "src", "api", "openapi.json");
  const paths = JSON.parse(readFileSync(file, "utf8")).paths as Record<string, object>;
  return Object.entries(paths).flatMap(([route, operations]) =>
    Object.keys(operations).map((method) => ({
      method: method.toUpperCase(),
      path: route.replace(/\{[^}]+\}/g, "1"),
    })),
  );
}

test.describe("signed out (R27)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("every page shows the sign-in screen at its own address", async ({ page }) => {
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(url);
    }
  });

  test("every API route refuses", async ({ request }) => {
    const routes = apiRoutes();
    expect(routes.length).toBeGreaterThan(20);
    for (const { method, path: route } of routes) {
      const response = await request.fetch(`${API_URL}${route}`, { method });
      expect(response.status(), `${method} ${route}`).toBe(401);
    }
  });

  test("a wrong password is refused, without saying which part was wrong", async ({ page }) => {
    // The stand-in answers 400, as Supabase does, and the browser logs that.
    allowConsoleError(/status of 400/);
    await page.goto("/");
    await signInOnScreen(page, "not-the-password");
    await expect(page.getByRole("alert")).toHaveText("Email or password is wrong.");
    await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
  });

  test("signing in on a deal's address opens that deal, and survives a reload", async ({
    page,
  }) => {
    const [deal] = await apiGet<{ id: number; name: string }[]>("/deals");
    await page.goto(`/deals/${deal.id}`);
    await signInOnScreen(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(deal.name);
    expect(new URL(page.url()).pathname).toBe(`/deals/${deal.id}`);

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(deal.name);
  });

  test("signing out comes back to the sign-in screen, with no records on the page (R27, R28)", async ({
    page,
  }) => {
    const [deal] = await apiGet<{ id: number; name: string }[]>("/deals");
    await page.goto(`/deals/${deal.id}`);
    await signInOnScreen(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(deal.name);

    await page.getByRole("button", { name: `Account menu for ${TEST_USER.name}` }).click();
    await expect(page.getByRole("menu")).toContainText(TEST_USER.email);
    await page.getByRole("menuitem", { name: "Sign out" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
    await expect(page.getByText(deal.name)).toHaveCount(0);

    // Still signed out after a reload
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  });
});
