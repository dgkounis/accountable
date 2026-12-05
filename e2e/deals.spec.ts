import type { Page } from "@playwright/test";
import { apiGet } from "./api";
import { expect, test } from "./fixtures";

const table = (page: Page) => page.getByRole("region", { name: "Deals" });
const rows = (page: Page) => table(page).locator("tbody tr");

interface Deal {
  id: number;
  name: string;
  stage: string;
  probability: number;
  close_date: string | null;
  is_late: boolean;
}

test.describe("deals table (criteria 2, 3, 4)", () => {
  test("add, search, sort, edit and delete, kept after a refresh", async ({ page }) => {
    await page.goto("/deals");
    await expect(rows(page).first()).toBeVisible();

    await page.getByRole("main").getByRole("button", { name: "New deal" }).click();
    const dialog = page.getByRole("dialog", { name: "New deal" });
    await dialog.getByLabel("Name").fill("Dock scheduling pilot");
    await dialog.getByLabel("Organization").selectOption({ label: "Halvorsen Freight" });
    await expect(dialog.getByLabel("Main contact").locator("optgroup").first()).toHaveAttribute(
      "label",
      "At this organization",
    );
    await dialog.getByLabel("Main contact").selectOption({ label: "Ngozi Okoye" });
    await dialog.getByLabel("Value (USD)").fill("-4");
    await dialog.getByRole("button", { name: "Add deal" }).click();
    await expect(dialog.getByText("Enter a whole number of dollars, 0 or more")).toBeVisible();
    await dialog.getByLabel("Value (USD)").fill("27,500");
    await dialog.getByRole("button", { name: "Add deal" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Deal saved")).toBeVisible();

    await page.getByRole("searchbox").fill("dock sched");
    await expect(rows(page)).toHaveCount(1);
    const row = rows(page).first();
    await expect(row).toContainText("$27,500");
    await expect(row).toContainText("10%");
    await expect(row).toContainText("$2,750");
    await expect(row).toContainText("Ngozi Okoye");
    await page.reload();
    await expect(rows(page).first()).toContainText("Dock scheduling pilot");

    await page.getByRole("searchbox").fill("");
    await expect(rows(page)).toHaveCount(25);
    await table(page).getByRole("button", { name: "Value" }).click();
    await expect(table(page).getByRole("columnheader", { name: "Value" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await table(page).getByRole("button", { name: "Value" }).click();
    await expect(table(page).getByRole("columnheader", { name: "Value" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await expect(rows(page).first()).toContainText("$150,000");

    await page.getByRole("searchbox").fill("dock sched");
    await page.getByRole("button", { name: "Actions for Dock scheduling pilot" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit deal" });
    await edit.getByLabel("Value (USD)").fill("30000");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await page.reload();
    await expect(rows(page).first()).toContainText("$30,000");

    await page.getByRole("button", { name: "Actions for Dock scheduling pilot" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete Dock scheduling pilot?" });
    await expect(confirm).toContainText(
      "This also deletes its stage history. This can't be undone.",
    );
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No matches for ‘dock sched’")).toBeVisible();
  });

  test("a late deal stands out in the table (R8)", async ({ page }) => {
    const late = (await apiGet<Deal[]>("/deals")).filter((d) => d.is_late);
    expect(late.length).toBeGreaterThan(0);
    await page.goto("/deals");
    await expect(table(page).locator("[data-late]")).toHaveCount(await countLateOnFirstPage());
    await page.getByRole("searchbox").fill(late[0].name);
    const cell = rows(page).first().locator("td").first();
    await expect(cell.getByText("Late", { exact: true })).toBeVisible();
    await expect(cell.locator(".late-text")).toHaveCSS("color", "rgb(196, 42, 80)");
  });

  test("changing the stage in the form updates the probability and, for Won, the close date (R7)", async ({
    page,
  }) => {
    const meta = await apiGet<{ today: string }>("/meta");
    const deal = (await apiGet<Deal[]>("/deals")).find(
      (d) => d.stage === "negotiation" && !d.is_late,
    )!;
    await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
    await page.getByRole("button", { name: `Actions for ${deal.name}` }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit deal" });
    await edit.getByLabel("Stage").selectOption("won");
    await expect(edit.getByLabel("Probability of close (%)")).toHaveValue("100");
    await expect(edit.getByLabel("Close date")).toHaveValue(meta.today);
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await page.reload();
    const row = rows(page).first();
    await expect(row).toContainText("Won");
    await expect(row).toContainText("100%");
    const saved = await apiGet<Deal>(`/deals/${deal.id}`);
    expect(saved.close_date).toBe(meta.today);
  });
});

/** Late deals among the first 25 by close date (the table's default sort). */
async function countLateOnFirstPage(): Promise<number> {
  const deals = await apiGet<Deal[]>("/deals");
  const sorted = [...deals].sort((a, b) => {
    if (a.close_date === b.close_date) return 0;
    if (!a.close_date) return 1;
    if (!b.close_date) return -1;
    return a.close_date < b.close_date ? -1 : 1;
  });
  return sorted.slice(0, 25).filter((d) => d.is_late).length;
}

test("the deal page shows stage, probability, expected revenue and the late warning, with Edit and Delete (R16)", async ({
  page,
}) => {
  const deal = (
    await apiGet<
      (Deal & {
        value: number;
        expected_revenue: number;
        organization_name: string;
        contact_name: string;
      })[]
    >("/deals")
  ).find((d) => d.is_late)!;
  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  // Click the close-date cell: the middle of the row is the organization link
  await rows(page).first().locator("td").first().click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(page.getByTestId("deal-stats")).toContainText(
    deal.stage.charAt(0).toUpperCase() + deal.stage.slice(1),
  );
  await expect(page.getByTestId("deal-probability")).toHaveText(`${deal.probability}%`);
  await expect(page.getByTestId("deal-expected")).toHaveText(
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(deal.expected_revenue),
  );
  await expect(page.getByTestId("late-banner")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Organization" })
      .getByRole("link", { name: deal.organization_name }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Main contact" })
      .getByRole("link", { name: deal.contact_name }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Close date").fill("2030-01-31");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByTestId("late-banner")).toHaveCount(0);

  await page.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog", { name: `Delete ${deal.name}?` })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page).toHaveURL(/\/deals$/);
  await page.reload();
  await page.getByRole("searchbox").fill(deal.name);
  await expect(page.getByText(`No matches for ‘${deal.name}’`)).toBeVisible();
});
