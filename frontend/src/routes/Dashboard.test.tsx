import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Dashboard as DashboardData } from "../api/types";
import { renderWithProviders } from "../test/render";
import { countChange, Dashboard, revenueChange, summaryLine, winRateChange } from "./Dashboard";
import { PRIYA, SAM } from "../test/factories";

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}-01`,
  revenue_won: i * 10_000,
  deals_won: i % 3,
}));

function followUp(id: number, date: string, description = `Follow-up ${id}`) {
  return {
    id,
    type: "call" as const,
    description,
    follow_up_date: date,
    contact: { id: 1, name: "Priya Shah" },
    deal: null,
  };
}

function sample(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    today: "2026-12-03",
    open_deal_count: 20,
    late_deal_count: 4,
    open_value: 1_147_500,
    expected_revenue: 407_650,
    revenue_won: 705_000,
    revenue_won_previous: 597_000,
    deals_won: 14,
    deals_won_previous: 11,
    win_rate: 70,
    win_rate_previous: 64,
    months,
    funnel: [
      { stage: "new", count: 40, value: 2_100_000 },
      { stage: "qualified", count: 34, value: 1_900_000 },
      { stage: "proposal", count: 26, value: 1_500_000 },
      { stage: "negotiation", count: 19, value: 1_100_000 },
      { stage: "won", count: 14, value: 705_000 },
    ],
    pipeline: [
      { stage: "new", count: 5, usual_probability: 10, value: 158_500, expected_revenue: 15_850 },
      {
        stage: "qualified",
        count: 6,
        usual_probability: 20,
        value: 339_000,
        expected_revenue: 67_800,
      },
    ],
    follow_ups: {
      overdue: [1, 2, 3, 4, 5, 6].map((i) =>
        followUp(i, `2026-11-${String(20 + i).padStart(2, "0")}`),
      ),
      coming_up: [7, 8, 9, 10, 11, 12].map((i) => followUp(i, "2026-12-05")),
    },
    recent: [],
    ...overrides,
  };
}

const show = (data: DashboardData) =>
  renderWithProviders(<Dashboard />, { data: { '["dashboard"]': data } });

describe("the summary line (D7)", () => {
  it("counts open and late deals in words", () => {
    expect(summaryLine(20, 4)).toBe("Twenty open deals, four of them running late.");
    expect(summaryLine(42, 1)).toBe("Forty-two open deals, one of them running late.");
  });

  it("leaves out the second half when no deals are late", () => {
    expect(summaryLine(20, 0)).toBe("Twenty open deals.");
    expect(summaryLine(1, 0)).toBe("One open deal.");
    expect(summaryLine(0, 0)).toBe("No open deals.");
  });

  it("reads naturally when every open deal is late", () => {
    expect(summaryLine(3, 3)).toBe("Three open deals, all of them running late.");
    expect(summaryLine(1, 1)).toBe("One open deal, and it's running late.");
  });

  it("shows under the heading", () => {
    show(sample());
    expect(screen.getByTestId("summary-line")).toHaveTextContent(
      "Twenty open deals, four of them running late.",
    );
    expect(screen.getByText("Thursday 3 December")).toBeInTheDocument();
  });
});

describe("comparisons with the previous 12 months", () => {
  it("words each change", () => {
    expect(revenueChange(705_000, 597_000)).toMatchObject({ text: "+18%", down: false });
    expect(revenueChange(500, 1_000)).toMatchObject({ text: "−50%", down: true });
    expect(revenueChange(1_000, 0).rest).toBe("Nothing won in the previous 12 months");
    expect(countChange(14, 11).text).toBe("+3");
    expect(winRateChange(70, 64).text).toBe("+6 pts");
    expect(winRateChange(null, 64).rest).toBe("No deals closed in the last 12 months");
  });
});

describe("follow-ups (R10, D7)", () => {
  it("shows the 4 most overdue and the next 4, with each group's count", () => {
    show(sample());
    const overdue = screen.getByTestId("overdue");
    expect(within(overdue).getByTestId("group-count")).toHaveTextContent("6");
    expect(within(overdue).getAllByTestId("follow-up")).toHaveLength(4);
    expect(within(overdue).getAllByTestId("follow-up")[0]).toHaveTextContent("Follow-up 1");
    expect(within(overdue).getAllByTestId("follow-up")[0]).toHaveTextContent("12 days overdue");
    const comingUp = screen.getByTestId("coming-up");
    expect(within(comingUp).getByTestId("group-count")).toHaveTextContent("6");
    expect(within(comingUp).getAllByTestId("follow-up")).toHaveLength(4);
    expect(within(comingUp).getAllByTestId("follow-up")[0]).toHaveTextContent("Due Sat 5 Dec");
  });

  it("opens the full list from View all, with the total count", async () => {
    show(sample());
    await userEvent.click(screen.getByRole("button", { name: "View all 12 follow-ups" }));
    const dialog = await screen.findByRole("dialog", { name: "All follow-ups" });
    expect(within(dialog).getAllByTestId("follow-up")).toHaveLength(12);
  });

  it("says so when nothing is due", () => {
    show(sample({ follow_ups: { overdue: [], coming_up: [] } }));
    expect(screen.getByText("Nothing due this week.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /View all/ })).toBeNull();
  });

  it("leaves out an empty group", () => {
    show(sample({ follow_ups: { overdue: [], coming_up: [followUp(7, "2026-12-03")] } }));
    expect(screen.queryByTestId("overdue")).toBeNull();
    expect(screen.getByText("Due today")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View all 1 follow-up" })).toBeInTheDocument();
  });
});

describe("recent activity (D7)", () => {
  it("links each entry to its deal, or else its contact", () => {
    show(
      sample({
        recent: [
          {
            kind: "stage_change",
            by: PRIYA,
            id: 1,
            at: "2026-12-02T10:00:00Z",
            description: "Moved from Proposal to Won",
            deal: { id: 3, name: "POS integration" },
          },
          {
            kind: "activity",
            by: SAM,
            id: 2,
            at: "2026-12-02T09:00:00Z",
            description: "Called about pricing",
            type: "call",
            contact: { id: 7, name: "Jonas Weber" },
          },
          {
            kind: "activity",
            id: 3,
            at: "2026-12-01T09:00:00Z",
            by: PRIYA,
            description: "A loose note",
          },
        ],
      }),
    );
    const entries = screen.getAllByTestId("recent-entry");
    expect(entries).toHaveLength(3);
    expect(within(entries[0]).getByRole("link", { name: "POS integration" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
    expect(within(entries[1]).getByRole("link", { name: "Jonas Weber" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    expect(within(entries[2]).queryByRole("link")).toBeNull();
  });

  it("says who added each entry (R26)", () => {
    show(
      sample({
        recent: [
          {
            kind: "activity",
            by: SAM,
            id: 2,
            at: "2026-12-02T09:00:00Z",
            description: "Called about pricing",
            type: "call",
            contact: { id: 7, name: "Jonas Weber" },
          },
        ],
      }),
    );
    expect(screen.getByTestId("recent-entry")).toHaveTextContent(/Jonas Weber · Sam Lee · /);
  });

  it("says so when nothing has been logged", () => {
    show(sample({ recent: [] }));
    expect(
      screen.getByText(/Nothing logged yet. Activities and stage changes/),
    ).toBeInTheDocument();
  });
});

describe("the win rate with nothing to compare", () => {
  it("says no deals closed in the previous 12 months", () => {
    expect(winRateChange(70, null).rest).toBe("No deals closed in the previous 12 months");
    expect(winRateChange(64, 64).rest).toBe("The same as the previous 12 months");
  });
});
