import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const BLACK = "rgb(0, 0, 0)";

const toggle = (page: Page) => page.getByRole("button", { name: "Dark mode" });
const pageBackground = (page: Page) => page.locator("body");

test.describe("dark mode (R24, intent success criterion 2)", () => {
  test("a fresh browser opens in light mode", async ({ page }) => {
    await page.goto("/");
    await expect(pageBackground(page)).toHaveCSS("background-color", LIGHT_PAGE);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("the toggle switches the page and its dialogs, and the choice is remembered", async ({
    page,
  }) => {
    await page.goto("/");
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);
    await expect(page.locator(".panel").first()).toHaveCSS("background-color", BLACK);

    await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);

    await page.reload();
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", DARK_PAGE);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "New deal" }).first().click();
    await expect(page.getByRole("dialog", { name: "New deal" })).toHaveCSS(
      "background-color",
      BLACK,
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await toggle(page).click();
    await page.reload();
    await expect(page.getByTestId("deal-card").first()).toBeVisible();
    await expect(pageBackground(page)).toHaveCSS("background-color", LIGHT_PAGE);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  });
});
