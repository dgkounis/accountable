import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../api/types";
import { NewDealProvider } from "../components/NewDeal";
import { fakeApi } from "../test/fakeApi";
import { deal } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { Deals } from "./Deals";

afterEach(() => vi.unstubAllGlobals());

const TODAY = "2026-12-03";

const late = deal(1, {
  name: "POS integration",
  stage: "proposal",
  close_date: "2026-11-27",
  is_late: true,
  value: 46_000,
  probability: 40,
  expected_revenue: 18_400,
  organization_id: 4,
  organization_name: "Lumen Retail Co.",
  contact_id: 7,
  contact_name: "Jonas Weber",
});
const undated = deal(2, { name: "Loyalty app" });

function show(deals: Deal[]) {
  fakeApi({ "GET /deals/2/delete-impact": { body: { activities: 0 } } });
  return renderWithProviders(
    <NewDealProvider>
      <Deals />
    </NewDealProvider>,
    {
      url: "/deals",
      data: {
        '["deals"]': deals,
        '["meta"]': { today: TODAY, stages: [], statuses: [], activity_types: [] },
      },
    },
  );
}

describe("Deals (R14)", () => {
  it("lists each deal with its close date, stage, links and figures", () => {
    show([late, undated]);
    const row = screen.getByRole("link", { name: "POS integration" }).closest("tr")!;
    expect(within(row).getByText("Late")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Lumen Retail Co." })).toHaveAttribute(
      "href",
      "/organizations/4",
    );
    expect(within(row).getByRole("link", { name: "Jonas Weber" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    expect(within(row).getByText("$46,000")).toBeInTheDocument();
    expect(within(row).getByText("40%")).toBeInTheDocument();
    expect(within(row).getByText("$18,400")).toBeInTheDocument();
    const other = screen.getByRole("link", { name: "Loyalty app" }).closest("tr")!;
    expect(within(other).getByText("No date")).toBeInTheDocument();
  });

  it("puts deals with a close date first, soonest first", () => {
    show([undated, late]);
    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => within(r).getAllByRole("link")[0].textContent);
    expect(names).toEqual(["POS integration", "Loyalty app"]);
  });

  it("sorts by stage, organization, contact, value, probability and expected revenue", async () => {
    const lumen = { organization_id: 4, contact_id: 7 };
    show([
      deal(1, {
        ...lumen,
        name: "Big",
        stage: "negotiation",
        value: 90_000,
        probability: 60,
        expected_revenue: 54_000,
      }),
      deal(2, {
        ...lumen,
        name: "Small",
        stage: "new",
        value: 5_000,
        probability: 10,
        expected_revenue: 500,
      }),
      deal(3, {
        ...lumen,
        name: "Middle",
        stage: "qualified",
        value: 20_000,
        probability: 20,
        expected_revenue: 4_000,
        organization_name: "Acme",
        contact_name: "Ana",
      }),
    ]);
    const firstName = () =>
      within(screen.getAllByRole("row")[1]).getAllByRole("link")[0].textContent;
    const sortBy = async (heading: string, first: string) => {
      await userEvent.click(screen.getByRole("button", { name: heading }));
      expect(firstName()).toBe(first);
    };
    await sortBy("Stage", "Small");
    await sortBy("Organization", "Middle");
    await sortBy("Main contact", "Middle");
    await sortBy("Value", "Small");
    await sortBy("Probability", "Small");
    await sortBy("Expected revenue", "Small");
    await sortBy("Name", "Big");
  });

  it("opens the new deal form from the header and from an empty table", async () => {
    show([]);
    expect(
      screen.getByText("No deals here yet. Add one to start tracking it."),
    ).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: /New deal/ });
    expect(buttons).toHaveLength(2);
    await userEvent.click(buttons[0]);
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await userEvent.click(buttons[1]);
    expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  });

  it("shows loading, then why the list couldn't load", async () => {
    fakeApi({ "GET /deals": { status: 500, body: { detail: "The database is busy" } } });
    renderWithProviders(<Deals />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
  });

  it("edits and deletes a row from its actions menu", async () => {
    show([late, undated]);
    await userEvent.click(screen.getByRole("button", { name: "Actions for POS integration" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const form = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(form).getByDisplayValue("POS integration")).toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));

    await userEvent.click(screen.getByRole("button", { name: "Actions for Loyalty app" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete Loyalty app?" });
    expect(
      await within(confirm).findByText(/This also deletes its stage history/),
    ).toBeInTheDocument();
  });
});
