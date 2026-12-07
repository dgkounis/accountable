import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal, DealDetail, TimelineEntry } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { CHANGED, PRIYA, UNCHANGED, authors, deal } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { DealPage } from "./DealPage";

afterEach(() => vi.unstubAllGlobals());

const META = { today: "2026-12-03", stages: [], statuses: [], activity_types: [] };

const pos: DealDetail = {
  ...authors(),
  ...deal(3, {
    name: "POS integration",
    stage: "proposal",
    value: 46_000,
    probability: 40,
    expected_revenue: 18_400,
    close_date: "2026-11-27",
    is_late: true,
    organization_id: 4,
    organization_name: "Lumen Retail Co.",
    contact_id: 7,
    contact_name: "Jonas Weber",
  }),
};

const moved: TimelineEntry = {
  kind: "stage_change",
  by: PRIYA,
  id: 21,
  at: "2026-11-20T10:00:00Z",
  description: "Moved from Qualified to Proposal",
  from_stage: "qualified",
  to_stage: "proposal",
};

function show(url: string, data: Record<string, unknown> = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/deals" element={<p>The deals list</p>} />
    </Routes>,
    { url, data: { '["meta"]': META, ...data } },
  );
}

const loaded = (detail: Deal, timeline: TimelineEntry[] = [moved]) => ({
  '["deals",3]': detail,
  '["deals",3,"timeline"]': timeline,
});

describe("DealPage (D9)", () => {
  it("says who added it and who last changed it, with short dates (R26)", () => {
    fakeApi();
    show("/deals/3", loaded({ ...pos, ...CHANGED }));
    const details = screen.getByRole("region", { name: "Deal details" });
    expect(within(details).getByTestId("authors")).toHaveTextContent(
      "Added by Priya Shah on 1 DecLast changed by Sam Lee on 2 Dec",
    );
  });

  it("leaves out the second line while nobody has changed it since it was added", () => {
    fakeApi();
    show("/deals/3", loaded({ ...pos, ...UNCHANGED }));
    const authors = screen.getByTestId("authors");
    expect(authors).toHaveTextContent("Added by Priya Shah on 1 Dec");
    expect(authors).not.toHaveTextContent("Last changed");
  });

  it("shows the deal's figures, late banner, links and timeline", () => {
    fakeApi();
    show("/deals/3", loaded(pos));
    expect(screen.getByRole("heading", { level: 1, name: "POS integration" })).toBeInTheDocument();
    expect(screen.getByTestId("deal-probability")).toHaveTextContent("40%");
    expect(screen.getByTestId("deal-expected")).toHaveTextContent("$18,400");
    expect(screen.getByTestId("late-banner")).toHaveTextContent(
      "Late: still open 6 days after its expected close date.",
    );
    const details = screen.getByRole("region", { name: "Deal details" });
    expect(within(details).getByText("Expected close")).toBeInTheDocument();
    expect(within(details).getByText("$46,000")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lumen Retail Co." })).toHaveAttribute(
      "href",
      "/organizations/4",
    );
    expect(screen.getByRole("link", { name: "Jonas Weber" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    expect(screen.getByText("Moved from Qualified to Proposal")).toBeInTheDocument();
  });

  it("shows a closed deal's close date, and says what isn't set yet", () => {
    fakeApi();
    show(
      "/deals/3",
      loaded(
        {
          ...pos,
          stage: "won",
          is_late: false,
          organization_id: null,
          organization_name: null,
          contact_id: null,
          contact_name: null,
        },
        [],
      ),
    );
    expect(screen.queryByTestId("late-banner")).toBeNull();
    expect(screen.getByText("Closed on")).toBeInTheDocument();
    expect(screen.getByText("No organization yet. Edit the deal to add one.")).toBeInTheDocument();
    expect(screen.getByText("No main contact yet. Edit the deal to add one.")).toBeInTheDocument();
    expect(screen.getByText(/Nothing logged yet/)).toBeInTheDocument();
  });

  it("says Not set for a deal without a close date", () => {
    fakeApi();
    show("/deals/3", loaded({ ...pos, close_date: null, is_late: false }));
    expect(screen.getByText("Not set")).toBeInTheDocument();
  });

  it("says the deal doesn't exist for an address that isn't a record", () => {
    fakeApi();
    show("/deals/new");
    expect(screen.getByRole("heading", { name: "This deal doesn't exist" })).toBeInTheDocument();
  });

  it("says the deal doesn't exist once it has been deleted", async () => {
    fakeApi({ "GET /deals/9": { status: 404, body: { detail: "Not found" } } });
    show("/deals/9");
    expect(
      await screen.findByRole("heading", { name: "This deal doesn't exist" }),
    ).toBeInTheDocument();
  });

  it("shows loading, then why the deal couldn't load", async () => {
    fakeApi({ "GET /deals/3": { status: 500, body: { detail: "The database is busy" } } });
    show("/deals/3");
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
  });

  it("says why the timeline couldn't load", async () => {
    fakeApi({ "GET /deals/3/timeline": { status: 500, body: { detail: "Timeline unavailable" } } });
    show("/deals/3", { '["deals",3]': pos });
    expect(await screen.findByRole("alert")).toHaveTextContent("Timeline unavailable");
  });

  it("opens the form to edit the deal", async () => {
    fakeApi();
    show("/deals/3", loaded(pos));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(dialog).getByDisplayValue("POS integration")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes back to the list after deleting the deal", async () => {
    const api = fakeApi({
      "GET /deals/3/delete-impact": { body: { activities: 2 } },
      "DELETE /deals/3": { status: 204 },
      "GET /meta": { body: META },
    });
    show("/deals/3", loaded(pos));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete POS integration?" });
    await within(confirm).findByText(/This also deletes its 2 activities and its stage history/);
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("The deals list")).toBeInTheDocument();
    await api.sent("DELETE", "/deals/3");
  });
});
