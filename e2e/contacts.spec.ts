import type { Page } from "@playwright/test";
import { apiGet } from "./api";
import { expect, test } from "./fixtures";

const table = (page: Page) => page.getByRole("region", { name: "Contacts" });
const rows = (page: Page) => table(page).locator("tbody tr");
const filter = (page: Page, name: RegExp) =>
  page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name });

interface Contact {
  id: number;
  name: string;
  status: string;
}

test.describe("contacts table (criteria 2, 3)", () => {
  test("add a lead and a customer, edit and delete, kept after a refresh", async ({ page }) => {
    await page.goto("/contacts");
    await expect(rows(page).first()).toBeVisible();

    await page.getByRole("button", { name: "New contact" }).click();
    let dialog = page.getByRole("dialog", { name: "New contact" });
    await expect(dialog.getByLabel("Status")).toHaveValue("lead");
    await dialog.getByLabel("Name").fill("Imogen Lake");
    await dialog.getByLabel("Email").fill("imogen@");
    await dialog.getByRole("button", { name: "Add contact" }).click();
    await expect(dialog.getByText("Enter a valid email address")).toBeVisible();
    await dialog.getByLabel("Email").fill("imogen@lake.example");
    await dialog.getByLabel("Organization").selectOption({ label: "Kestrel Media" });
    await dialog.getByRole("button", { name: "Add contact" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "New contact" }).click();
    dialog = page.getByRole("dialog", { name: "New contact" });
    await dialog.getByLabel("Name").fill("Oscar Vance");
    await dialog.getByLabel("Status").selectOption("customer");
    await dialog.getByRole("button", { name: "Add contact" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("searchbox").fill("imogen");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("Lead");
    await expect(rows(page).first()).toContainText("Kestrel Media");
    await page.getByRole("searchbox").fill("lake.example");
    await expect(rows(page)).toHaveCount(1);
    await page.getByRole("searchbox").fill("oscar");
    await expect(rows(page).first()).toContainText("Customer");

    await page.reload();
    await expect(rows(page).first()).toContainText("Oscar Vance");

    await page.getByRole("button", { name: "Actions for Oscar Vance" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit contact" });
    await edit.getByLabel("Job title").fill("Head of Finance");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await page.reload();
    await expect(rows(page).first()).toContainText("Head of Finance");

    await page.getByRole("button", { name: "Actions for Oscar Vance" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete Oscar Vance?" });
    await expect(confirm).toContainText("This can't be undone.");
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No matches for ‘oscar’")).toBeVisible();
    await page.reload();
    await expect(page.getByText("No matches for ‘oscar’")).toBeVisible();
  });

  test("the status filter, with counts, works with search (R15)", async ({ page }) => {
    const contacts = await apiGet<Contact[]>("/contacts");
    const count = (status: string) => contacts.filter((c) => c.status === status).length;
    await page.goto("/contacts");
    await expect(filter(page, /^All/)).toContainText(String(contacts.length));
    await expect(filter(page, /^Leads/)).toContainText(String(count("lead")));
    await expect(filter(page, /^Qualified/)).toContainText(String(count("qualified")));
    await expect(filter(page, /^Customers/)).toContainText(String(count("customer")));

    await filter(page, /^Customers/).click();
    await expect(page.getByTestId("row-count")).toHaveText(
      `Showing 1 to ${count("customer")} of ${count("customer")}`,
    );
    for (const text of await rows(page).locator("td:nth-child(2)").allTextContents())
      expect(text).toBe("Customer");

    await page.getByRole("searchbox").fill("halvorsen");
    const expected = (
      await apiGet<(Contact & { organization_name: string | null })[]>("/contacts")
    ).filter((c) => c.status === "customer" && c.organization_name === "Halvorsen Freight");
    await expect(rows(page)).toHaveCount(expected.length);
    await page.reload();
    await expect(filter(page, /^Customers/)).toHaveAttribute("aria-pressed", "true");
    await expect(rows(page)).toHaveCount(expected.length);
  });

  test("deleting removes their activities and keeps their deals (R11)", async ({ page }) => {
    const contacts = await apiGet<Contact[]>("/contacts");
    const target = contacts.find((c) => c.name === "Tomas Berg")!;
    const impact = await apiGet<{ activities: number; deals: number }>(
      `/contacts/${target.id}/delete-impact`,
    );
    const detail = await apiGet<{ deals: { id: number }[] }>(`/contacts/${target.id}`);

    await page.goto("/contacts?q=tomas");
    await page.getByRole("button", { name: "Actions for Tomas Berg" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete Tomas Berg?" });
    await expect(confirm).toContainText(
      `This also deletes ${impact.activities} ${impact.activities === 1 ? "activity" : "activities"} logged on Tomas Berg. The ${impact.deals} deals where Tomas Berg is the main contact will be kept, with no main contact.`,
    );
    await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No matches for ‘tomas’")).toBeVisible();
    const deal = await apiGet<{ contact_id: number | null }>(`/deals/${detail.deals[0].id}`);
    expect(deal.contact_id).toBeNull();
  });
});

test("the contact page shows their organization and deals (R16)", async ({ page }) => {
  const contact = (await apiGet<Contact[]>("/contacts")).find((c) => c.name === "Kwame Mensah")!;
  const detail = await apiGet<{ organization_name: string; deals: { name: string }[] }>(
    `/contacts/${contact.id}`,
  );
  await page.goto("/contacts?q=kwame");
  await table(page).locator("tbody tr").first().click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`));
  await expect(
    page
      .getByRole("region", { name: "Organization" })
      .getByRole("link", { name: detail.organization_name }),
  ).toBeVisible();
  const deals = page.getByRole("region", { name: "Deals" });
  for (const d of detail.deals)
    await expect(deals.getByRole("link", { name: d.name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Log activity" })).toBeVisible();
});

test("delete from the contact page goes back to the table", async ({ page }) => {
  const contact = (await apiGet<Contact[]>("/contacts")).find((c) => c.name === "Lily Chen")!;
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog", { name: "Delete Lily Chen?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page).toHaveURL(/\/contacts$/);
  await page.getByRole("searchbox").fill("lily chen");
  await expect(page.getByText("No matches for ‘lily chen’")).toBeVisible();
});
