import { expect, type Page } from "@playwright/test";
import { TEST_USER } from "./env";

/** Fill in the sign-in screen as the test user, and wait for the app when the password is right. */
export async function signInOnScreen(page: Page, password = TEST_USER.password): Promise<void> {
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(TEST_USER.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  if (password === TEST_USER.password) {
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
  }
}
