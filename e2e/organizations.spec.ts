import { apiGet } from "./api";
import { expect, test } from "./fixtures";

const table = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Organizations" });
const rows = (page: import("@playwright/test").Page) => table(page).locator("tbody tr");

test.describe("organizations table (criteria 2, 3)", () => {
  test("add, search, edit and delete, with changes kept after a refresh", async ({ page }) => {
    await page.goto("/organizations");
    await expect(rows(page).first()).toBeVisible();

    // Add
    await page.getByRole("button", { name: "New organization" }).click();
    const dialog = page.getByRole("dialog", { name: "New organization" });
    await dialog.getByLabel("Name").fill("Bluewater Shipping");
    await dialog.getByLabel("Website").fill("bluewater");
    await dialog.getByRole("button", { name: "Add organization" }).click();
    await expect(
      dialog.getByText("Enter a web address starting with http:// or https://"),
    ).toBeVisible();
    await dialog.getByLabel("Website").fill("https://bluewater.example");
    await dialog.getByLabel("Industry").fill("Logistics");
    await dialog.getByRole("button", { name: "Add organization" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Organization saved")).toBeVisible();

    // Search ignores case
    await page.getByRole("searchbox").fill("BLUEWATER");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("Bluewater Shipping");
    await expect(rows(page).first()).toContainText("Logistics");

    // Refresh keeps the search and the record
    await page.reload();
    await expect(page.getByRole("searchbox")).toHaveValue("BLUEWATER");
    await expect(rows(page)).toHaveCount(1);

    // Edit
    await page.getByRole("button", { name: "Actions for Bluewater Shipping" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit organization" });
    await edit.getByLabel("Name").fill("Bluewater Shipping Group");
    await edit.getByLabel("Name").press("Enter");
    await expect(edit).toBeHidden();
    await page.getByRole("searchbox").fill("bluewater");
    await expect(rows(page).first()).toContainText("Bluewater Shipping Group");
    await page.reload();
    await expect(rows(page).first()).toContainText("Bluewater Shipping Group");

    // Delete, with the confirmation's counts
    await page.getByRole("button", { name: "Actions for Bluewater Shipping Group" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete Bluewater Shipping Group?" });
    await expect(confirm).toContainText("This can't be undone.");
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No matches for ‘bluewater’")).toBeVisible();
    await page.reload();
    await expect(page.getByText("No matches for ‘bluewater’")).toBeVisible();
  });

  test("deleting keeps the contacts and deals, as the confirmation says (R11)", async ({
    page,
  }) => {
    const orgs =
      await apiGet<{ id: number; name: string; contact_count: number }[]>("/organizations");
    const target = orgs.find((o) => o.name === "Pennant Foods")!;
    const impact = await apiGet<{ contacts: number; deals: number }>(
      `/organizations/${target.id}/delete-impact`,
    );
    const before = await apiGet<{ contacts: { id: number }[]; deals: { id: number }[] }>(
      `/organizations/${target.id}`,
    );

    await page.goto("/organizations?q=pennant");
    await page.getByRole("button", { name: "Actions for Pennant Foods" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete Pennant Foods?" });
    await expect(confirm).toContainText(
      `Its ${impact.contacts} contacts and ${impact.deals} deals will be kept, with no organization. This can't be undone.`,
    );
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No matches for ‘pennant’")).toBeVisible();

    const contact = await apiGet<{ organization_id: number | null }>(
      `/contacts/${before.contacts[0].id}`,
    );
    const deal = await apiGet<{ organization_id: number | null }>(`/deals/${before.deals[0].id}`);
    expect(contact.organization_id).toBeNull();
    expect(deal.organization_id).toBeNull();
  });

  test("sort by heading in both directions and page through", async ({ page }) => {
    for (let i = 1; i <= 12; i++) {
      await fetch(`http://127.0.0.1:8100/api/organizations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Zz Paging Co ${String(i).padStart(2, "0")}` }),
      });
    }
    const total = (await apiGet<unknown[]>("/organizations")).length;
    await page.goto("/organizations");
    await expect(rows(page)).toHaveCount(25);
    await expect(page.getByTestId("row-count")).toHaveText(`Showing 1 to 25 of ${total}`);
    await expect(rows(page).first()).toContainText("Arbor Dental Group");

    await table(page).getByRole("button", { name: "Name" }).click();
    await expect(table(page).getByRole("columnheader", { name: "Name" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await expect(rows(page).first()).toContainText("Zz Paging Co 12");

    await table(page).getByRole("button", { name: "Open value" }).click();
    const first = await rows(page).first().locator("td").nth(5).textContent();
    expect(first).toBe("$0");

    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByTestId("row-count")).toHaveText(`Showing 26 to ${total} of ${total}`);
    await page.reload();
    await expect(page.getByTestId("row-count")).toHaveText(`Showing 26 to ${total} of ${total}`);
  });
});

test("the organization page shows its contacts, deals and combined timeline (R16, R12)", async ({
  page,
}) => {
  const org = (await apiGet<{ id: number; name: string }[]>("/organizations")).find(
    (o) => o.name === "Ironleaf Manufacturing",
  )!;
  const detail = await apiGet<{ contacts: { name: string }[]; deals: { name: string }[] }>(
    `/organizations/${org.id}`,
  );
  const timeline = await apiGet<{ description: string }[]>(`/organizations/${org.id}/timeline`);
  await page.goto("/organizations?q=ironleaf");
  await page.getByRole("link", { name: "Ironleaf Manufacturing" }).click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ironleaf Manufacturing");
  const contacts = page.getByRole("region", { name: "Contacts" });
  for (const c of detail.contacts)
    await expect(contacts.getByRole("link", { name: c.name })).toBeVisible();
  const deals = page.getByRole("region", { name: "Deals" });
  for (const d of detail.deals)
    await expect(deals.getByRole("link", { name: d.name })).toBeVisible();
  await expect(page.getByTestId("timeline-entry")).toHaveCount(timeline.length);
  await expect(page.getByTestId("timeline-entry").first()).toContainText(timeline[0].description);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ironleaf Manufacturing");
});
