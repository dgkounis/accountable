import type { Page } from "@playwright/test";
import { apiGet } from "./api";
import { expect, test } from "./fixtures";

interface Contact {
  id: number;
  name: string;
}
interface Deal {
  id: number;
  name: string;
  stage: string;
  contact_id: number | null;
  contact_name: string | null;
}

const timeline = (page: Page) => page.getByTestId("timeline");
const entries = (page: Page) => page.getByTestId("timeline-entry");
const entryTexts = (page: Page) =>
  page.locator("[data-testid=timeline-entry] .entry-text").allTextContents();

async function log(page: Page, type: "Note" | "Call" | "Email", text: string, followUp?: string) {
  const box = page.getByRole("region", { name: "Log activity" });
  await box.getByRole("button", { name: type }).click();
  await box.getByLabel("Description").fill(text);
  if (followUp) await box.getByLabel("Follow up on").fill(followUp);
  await box.getByRole("button", { name: "Log activity" }).click();
  await expect(timeline(page).getByText(text)).toBeVisible();
}

test.describe("activities and timelines (criterion 5)", () => {
  test("log a note, call and email on a contact, newest first (R17)", async ({ page }) => {
    const contact = (await apiGet<Contact[]>("/contacts")).find((c) => c.name === "Lily Chen")!;
    await page.goto(`/contacts/${contact.id}`);
    await log(page, "Note", "Prefers email to calls");
    await log(page, "Call", "Talked about a spring project");
    await log(page, "Email", "Sent our rate card");
    const newest = [
      "Sent our rate card",
      "Talked about a spring project",
      "Prefers email to calls",
    ];
    await expect.poll(async () => (await entryTexts(page)).slice(0, 3)).toEqual(newest);
    await page.reload();
    await expect.poll(async () => (await entryTexts(page)).slice(0, 3)).toEqual(newest);
    await expect(entries(page).first().locator("svg.lucide-mail")).toBeVisible();
  });

  test("an activity on a deal also shows on its main contact's timeline (R12)", async ({
    page,
  }) => {
    const deal = (await apiGet<Deal[]>("/deals")).find((d) => d.name === "Warehouse analytics")!;
    await page.goto(`/deals/${deal.id}`);
    await log(page, "Call", "Agreed a pilot at the north warehouse");
    await page.getByRole("link", { name: deal.contact_name! }).first().click();
    await expect(page).toHaveURL(new RegExp(`/contacts/${deal.contact_id}$`));
    const entry = entries(page).filter({ hasText: "Agreed a pilot at the north warehouse" });
    await expect(entry).toBeVisible();
    await expect(entry.getByRole("link", { name: "Warehouse analytics" })).toBeVisible();
  });

  test("a stage change appears by itself, and it can be edited and deleted (R5, concern 4)", async ({
    page,
  }) => {
    const deal = (await apiGet<Deal[]>("/deals")).find((d) => d.name === "Supplier portal")!;
    await page.goto(`/deals/${deal.id}`);
    await page.getByRole("button", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit deal" });
    await edit.getByLabel("Stage").selectOption("proposal");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    const stageEntry = entries(page).first();
    await expect(stageEntry).toContainText("Moved from Qualified to Proposal");
    await expect(page.getByTestId("deal-probability")).toHaveText("40%");

    await page
      .getByRole("button", { name: "Actions for Moved from Qualified to Proposal" })
      .click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit stage change" });
    await dialog.getByLabel("Wording").fill("Moved to Proposal after the workshop");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(entries(page).first()).toContainText("Moved to Proposal after the workshop");

    await page
      .getByRole("button", { name: "Actions for Moved to Proposal after the workshop" })
      .click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(timeline(page).getByText("Moved to Proposal after the workshop")).toHaveCount(0);
    // The deal keeps its stage (concern 4)
    await expect(page.getByTestId("deal-stats")).toContainText("Proposal");
    await expect(page.getByTestId("deal-probability")).toHaveText("40%");
  });

  test("edit and delete an activity, and tick Done on a follow-up (R17)", async ({ page }) => {
    const contact = (await apiGet<Contact[]>("/contacts")).find((c) => c.name === "Kwabena Owusu")!;
    await page.goto(`/contacts/${contact.id}`);
    await log(page, "Call", "Check in after the holidays", "2026-12-20");
    const entry = entries(page).filter({ hasText: "Check in after the holidays" });
    await expect(entry.getByRole("checkbox")).toBeVisible();

    await page.getByRole("button", { name: "Actions for Check in after the holidays" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit activity" });
    await dialog.getByLabel("Description").fill("Check in after the new year");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    const edited = entries(page).filter({ hasText: "Check in after the new year" });
    await expect(edited).toBeVisible();

    await edited.getByRole("checkbox").click();
    await expect(edited.getByRole("checkbox")).toHaveAttribute("data-state", "checked");
    await page.reload();
    await expect(
      entries(page).filter({ hasText: "Check in after the new year" }).getByRole("checkbox"),
    ).toHaveAttribute("data-state", "checked");

    await page.getByRole("button", { name: "Actions for Check in after the new year" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(timeline(page).getByText("Check in after the new year")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Check in after the new year")).toHaveCount(0);
  });
});
