import { execSync } from "node:child_process";
import { apiGet, apiSend } from "./api";
import { DATABASE_URL, REPO_ROOT } from "./env";
import { expect, test } from "./fixtures";

test("npm run seed brings back the sample data (R21, criterion 2)", async ({ page }) => {
  const orgs = await apiGet<{ id: number; name: string }[]>("/organizations");
  for (const org of orgs.slice(0, 5)) await apiSend("DELETE", `/organizations/${org.id}`);
  await page.goto("/organizations");
  await expect(page.getByTestId("row-count")).toHaveText(
    `Showing 1 to ${orgs.length - 5} of ${orgs.length - 5}`,
  );

  execSync("npm run seed", {
    cwd: REPO_ROOT,
    env: { ...process.env, ACCOUNTABLE_DATABASE_URL: DATABASE_URL },
    stdio: "pipe",
  });

  await page.reload();
  await expect(page.getByTestId("row-count")).toHaveText(
    `Showing 1 to ${orgs.length} of ${orgs.length}`,
  );
  await expect(page.getByRole("link", { name: orgs[0].name, exact: true })).toBeVisible();
});
