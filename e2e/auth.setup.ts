import { SIGNED_IN_STATE } from "./env";
import { expect, test } from "./fixtures";
import { signInOnScreen } from "./signIn";

test.use({ storageState: { cookies: [], origins: [] } });

test("sign in as the test user through the sign-in screen", async ({ page }) => {
  await page.goto("/");
  await signInOnScreen(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales overview");
  await page.context().storageState({ path: SIGNED_IN_STATE });
});
