import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ContactDetail, TimelineEntry } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { CHANGED, PRIYA, UNCHANGED, authors, contact, deal } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { ContactPage } from "./ContactPage";

afterEach(() => vi.unstubAllGlobals());

const META = { today: "2026-12-03", stages: [], statuses: [], activity_types: [] };

const jonas: ContactDetail = {
  ...contact(7, "Jonas Weber", 4),
  ...authors(),
  organization_name: "Lumen Retail Co.",
  email: "jonas@lumen.example",
  phone: "555-0100",
  job_title: "Head of IT",
  status: "qualified",
  deals: [
    deal(3, { name: "POS integration", stage: "proposal", value: 46_000, is_late: true }),
    deal(5, { name: "Kiosk pilot", stage: "new", value: 12_000 }),
  ],
};

const call: TimelineEntry = {
  kind: "activity",
  by: PRIYA,
  id: 11,
  at: "2026-12-02T10:00:00Z",
  description: "Called about pricing",
  type: "call",
  follow_up_date: null,
  done: null,
  contact: { id: 7, name: "Jonas Weber" },
  deal: null,
};

function show(url: string, data: Record<string, unknown> = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/contacts" element={<p>The contacts list</p>} />
    </Routes>,
    { url, data: { '["meta"]': META, ...data } },
  );
}

const loaded = (detail: ContactDetail, timeline: TimelineEntry[] = [call]) => ({
  '["contacts",7]': detail,
  '["contacts",7,"timeline"]': timeline,
});

describe("ContactPage (D9)", () => {
  it("says who added it and who last changed it, with short dates (R26)", () => {
    fakeApi();
    show("/contacts/7", loaded({ ...jonas, ...CHANGED }));
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByTestId("authors")).toHaveTextContent(
      "Added by Priya Shah on 1 DecLast changed by Sam Lee on 2 Dec",
    );
  });

  it("leaves out the second line while nobody has changed it since it was added", () => {
    fakeApi();
    show("/contacts/7", loaded({ ...jonas, ...UNCHANGED }));
    const authors = screen.getByTestId("authors");
    expect(authors).toHaveTextContent("Added by Priya Shah on 1 Dec");
    expect(authors).not.toHaveTextContent("Last changed");
  });

  it("shows the contact's details, organization, deals and timeline", () => {
    fakeApi();
    show("/contacts/7", loaded(jonas));
    expect(screen.getByRole("heading", { level: 1, name: "Jonas Weber" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "jonas@lumen.example" })).toHaveAttribute(
      "href",
      "mailto:jonas@lumen.example",
    );
    expect(screen.getByText("555-0100")).toBeInTheDocument();
    expect(screen.getAllByText("Head of IT")).toHaveLength(2);

    const organization = screen.getByRole("region", { name: "Organization" });
    expect(within(organization).getByRole("link", { name: "Lumen Retail Co." })).toHaveAttribute(
      "href",
      "/organizations/4",
    );

    const deals = screen.getByRole("region", { name: "Deals" });
    expect(within(deals).getByText("2 deals as main contact")).toBeInTheDocument();
    const late = within(deals).getByRole("link", { name: "POS integration" }).closest(".list-row")!;
    expect(within(late as HTMLElement).getByText("Late")).toBeInTheDocument();
    expect(within(deals).getByText("$12,000")).toBeInTheDocument();

    expect(screen.getByRole("region", { name: "Log activity" })).toBeInTheDocument();
    expect(screen.getByText("Called about pricing")).toBeInTheDocument();
  });

  it("says when there is no organization, no deal and nothing logged", () => {
    fakeApi();
    show(
      "/contacts/7",
      loaded(
        {
          ...jonas,
          organization_id: null,
          organization_name: null,
          email: null,
          phone: null,
          job_title: null,
          deals: [],
        },
        [],
      ),
    );
    expect(
      screen.getByText("Jonas Weber isn't linked to an organization. Edit the contact to add one."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No deals here yet. Add one to start tracking it."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nothing logged yet/)).toBeInTheDocument();
    expect(screen.getAllByText("Not set")).toHaveLength(3);
  });

  it("says the contact doesn't exist for an address that isn't a record", () => {
    fakeApi();
    show("/contacts/0");
    expect(screen.getByRole("heading", { name: "This contact doesn't exist" })).toBeInTheDocument();
  });

  it("says the contact doesn't exist once it has been deleted", async () => {
    fakeApi({ "GET /contacts/9": { status: 404, body: { detail: "Not found" } } });
    show("/contacts/9");
    expect(
      await screen.findByRole("heading", { name: "This contact doesn't exist" }),
    ).toBeInTheDocument();
  });

  it("shows loading, then why the contact couldn't load", async () => {
    fakeApi({ "GET /contacts/7": { status: 500, body: { detail: "The database is busy" } } });
    show("/contacts/7");
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
  });

  it("shows the timeline loading, then why it couldn't load", async () => {
    fakeApi({
      "GET /contacts/7/timeline": { status: 500, body: { detail: "Timeline unavailable" } },
    });
    show("/contacts/7", { '["contacts",7]': jonas });
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("Timeline unavailable");
  });

  it("opens the forms to edit the contact and to add a deal for them", async () => {
    fakeApi();
    show("/contacts/7", loaded(jonas));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(within(dialog).getByDisplayValue("Jonas Weber")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  });

  it("goes back to the list after deleting the contact", async () => {
    const api = fakeApi({
      "GET /contacts/7/delete-impact": { body: { activities: 1, deals: 2 } },
      "DELETE /contacts/7": { status: 204 },
      "GET /meta": { body: META },
    });
    show("/contacts/7", loaded(jonas));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete Jonas Weber?" });
    await within(confirm).findByText(/The 2 deals where Jonas Weber is the main contact/);
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("The contacts list")).toBeInTheDocument();
    await api.sent("DELETE", "/contacts/7");
  });
});
