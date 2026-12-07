import type { Page } from "@playwright/test";
import { TEST_USER } from "./env";
import { expect, test } from "./fixtures";
import { signInOnScreen } from "./signIn";

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const BLACK = "rgb(0, 0, 0)";

const pageBackground = (page: Page) => page.locator("body");
const menuButton = (page: Page) =>
  page.getByRole("button", { name: `Account menu for ${TEST_USER.name}` });
const themeItem = (page: Page, name: "Light" | "Dark" | "System") =>
  page.getByRole("menuitemradio", { name });

/** Choose a theme in the user menu, then close it. */
async function chooseTheme(page: Page, name: "Light" | "Dark" | "System") {
  await menuButton(page).click();
  await themeItem(page, name).click();
  await expect(themeItem(page, name)).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

test.describe("Light, Dark or System in the user menu (R24, R28)", () => {
  test("a fresh browser opens in light mode, with Light checked", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(pageBackground(page)).toHaveCSS("background-color", LIGHT_PAGE);
    await menuButton(page).click();
    await expect(themeItem(page, "Light")).toBeChecked();
  });

  test("Dark switches the page and its dialogs, and is remembered", async ({ page }) => {
    await page.goto("/");
    await chooseTheme(page, "Dark");
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);
    await expect(page.locator(".panel").first()).toHaveCSS("background-color", BLACK);

    await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);

    await page.reload();
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);

    await page.getByRole("button", { name: "New deal" }).first().click();
    await expect(page.getByRole("dialog", { name: "New deal" })).toHaveCSS(
      "background-color",
      BLACK,
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await chooseTheme(page, "Light");
    await page.reload();
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", LIGHT_PAGE);
  });

  test("System follows the device, including a change while the page is open", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await chooseTheme(page, "System");
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);

    await page.emulateMedia({ colorScheme: "light" });
    await expect(pageBackground(page)).toHaveCSS("background-color", LIGHT_PAGE);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);

    await page.reload();
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);
  });
});

test.describe("the theme through signing out and in (R24)", () => {
  // Its own session: signing out ends the test user's sessions at the stand-in.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the sign-in screen keeps the theme, and so does the app after signing in", async ({
    page,
  }) => {
    await page.goto("/");
    await signInOnScreen(page);
    await chooseTheme(page, "Dark");

    await menuButton(page).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);

    await signInOnScreen(page);
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);
    await menuButton(page).click();
    await expect(themeItem(page, "Dark")).toBeChecked();
  });
});
