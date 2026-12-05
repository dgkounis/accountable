import type { Page } from "@playwright/test";
import { apiGet, money } from "./api";
import { expect, test } from "./fixtures";

interface Deal {
  id: number;
  name: string;
  stage: string;
  value: number;
  probability: number;
  expected_revenue: number;
  is_late: boolean;
}
interface Dashboard {
  today: string;
  revenue_won: number;
  deals_won: number;
  win_rate: number | null;
  open_deal_count: number;
  late_deal_count: number;
  funnel: { stage: string; count: number; value: number }[];
  pipeline: { stage: string; count: number; value: number; expected_revenue: number }[];
  follow_ups: { overdue: { description: string }[]; coming_up: { description: string }[] };
  recent: { description: string }[];
}

const OPEN = ["new", "qualified", "proposal", "negotiation"];
const WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
  "Twenty",
];

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sales overview" })).toBeVisible();
}

test.describe("dashboard (criteria 5, 6, 7, R19)", () => {
  test("the figures match the API and the deals list", async ({ page }) => {
    const data = await apiGet<Dashboard>("/dashboard");
    const deals = await apiGet<Deal[]>("/deals");
    const open = deals.filter((d) => OPEN.includes(d.stage));
    const late = open.filter((d) => d.is_late);
    await openDashboard(page);

    expect(open.length).toBe(data.open_deal_count);
    await expect(page.getByTestId("summary-line")).toHaveText(
      `${WORDS[open.length]} open deals, ${WORDS[late.length].toLowerCase()} of them running late.`,
    );
    await expect(page.getByTestId("open-value")).toHaveText(
      money(open.reduce((t, d) => t + d.value, 0)),
    );
    await expect(page.getByTestId("expected-revenue")).toHaveText(
      money(open.reduce((t, d) => t + d.expected_revenue, 0)),
    );
    await expect(page.getByTestId("kpi-revenue")).toHaveText(money(data.revenue_won));
    await expect(page.getByTestId("kpi-deals-won")).toHaveText(String(data.deals_won));
    await expect(page.getByTestId("kpi-win-rate")).toHaveText(`${Math.round(data.win_rate!)}%`);

    for (const step of data.pipeline) {
      const row = page.locator(`.stage-table tr[data-stage=${step.stage}]`);
      await expect(row).toContainText(money(step.value));
      await expect(row).toContainText(money(step.expected_revenue));
      await expect(
        page.getByTestId("stage-ribbon").locator(`[data-stage=${step.stage}]`),
      ).toHaveAttribute("data-value", String(step.value));
    }
    for (const step of data.funnel) {
      const bar = page.getByTestId("funnel").locator(`[data-stage=${step.stage}]`);
      await expect(bar).toHaveAttribute("data-value", String(step.value));
      await expect(bar).toHaveAttribute("data-count", String(step.count));
    }
    await expect(page.getByTestId("overdue").getByTestId("group-count")).toHaveText(
      String(data.follow_ups.overdue.length),
    );
    await expect(page.getByTestId("coming-up").getByTestId("group-count")).toHaveText(
      String(data.follow_ups.coming_up.length),
    );
    await expect(page.getByTestId("recent-entry")).toHaveCount(data.recent.length);
    await expect(page.getByTestId("recent-entry").first()).toContainText(
      data.recent[0].description,
    );
  });

  test("the line chart, bar chart, funnel and bar split by stage are all there", async ({
    page,
  }) => {
    await openDashboard(page);
    const line = page.getByRole("img", { name: "Revenue won by month" });
    await expect(line.locator(".recharts-area-curve")).toBeVisible();
    await expect(line.locator(".recharts-area-dots circle")).toHaveCount(12);
    const bars = page.getByRole("img", { name: "Deals won by month" });
    await expect(bars.locator(".recharts-cartesian-axis-tick")).not.toHaveCount(0);
    await expect(bars.locator(".recharts-bar-rectangle").first()).toBeVisible();
    await expect(page.getByTestId("funnel").locator("g[data-stage]")).toHaveCount(5);
    await expect(page.getByTestId("stage-ribbon").locator("[data-stage]")).toHaveCount(4);
  });

  test("winning a deal raises revenue won and deals won", async ({ page }) => {
    const before = await apiGet<Dashboard>("/dashboard");
    const deal = (await apiGet<Deal[]>("/deals")).find(
      (d) => d.stage === "proposal" && !d.is_late,
    )!;
    await page.goto(`/deals/${deal.id}`);
    await page.getByRole("button", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit deal" });
    await edit.getByLabel("Stage").selectOption("won");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();

    await page.getByRole("navigation").getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByTestId("kpi-revenue")).toHaveText(
      money(before.revenue_won + deal.value),
    );
    await expect(page.getByTestId("kpi-deals-won")).toHaveText(String(before.deals_won + 1));
    await expect(page.getByTestId("summary-line")).toContainText(
      `${WORDS[before.open_deal_count - 1]} open deals`,
    );
    await expect(page.getByTestId("recent-entry").first()).toContainText(
      "Moved from Proposal to Won",
    );
  });

  test("a new follow-up appears as coming up and goes away when marked done (R10)", async ({
    page,
  }) => {
    const before = await apiGet<Dashboard>("/dashboard");
    const contact = (await apiGet<{ id: number; name: string }[]>("/contacts"))[0];
    await page.goto(`/contacts/${contact.id}`);
    const box = page.getByRole("region", { name: "Log activity" });
    await box.getByLabel("Description").fill("Send the renewal quote");
    await box.getByLabel("Follow up on").fill(before.today);
    await box.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByTestId("timeline").getByText("Send the renewal quote")).toBeVisible();

    await page.getByRole("navigation").getByRole("link", { name: "Dashboard" }).click();
    const comingUp = page.getByTestId("coming-up");
    await expect(comingUp.getByTestId("group-count")).toHaveText(
      String(before.follow_ups.coming_up.length + 1),
    );
    const total = before.follow_ups.overdue.length + before.follow_ups.coming_up.length + 1;
    await page.getByRole("button", { name: `View all ${total} follow-ups` }).click();
    const dialog = page.getByRole("dialog", { name: "All follow-ups" });
    const row = dialog
      .getByTestId("coming-up")
      .getByTestId("follow-up")
      .filter({ hasText: "Send the renewal quote" });
    await expect(row).toContainText("Due today");
    await row.getByRole("checkbox").click();
    await expect(dialog.getByText("Send the renewal quote")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(comingUp.getByTestId("group-count")).toHaveText(
      String(before.follow_ups.coming_up.length),
    );
  });
});
