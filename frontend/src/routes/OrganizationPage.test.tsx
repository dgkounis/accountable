import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrganizationDetail, TimelineEntry } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { CHANGED, PRIYA, UNCHANGED, authors, contact, deal, org } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { OrganizationPage } from "./OrganizationPage";

afterEach(() => vi.unstubAllGlobals());

const lumen: OrganizationDetail = {
  ...org(1, "Lumen Retail Co.", "Retail"),
  ...authors(),
  website: "https://lumen.example",
  notes: "Prefers email",
  open_value: 46_000,
  contacts: [
    { ...contact(7, "Jonas Weber", 1), job_title: "Head of IT" },
    { ...contact(8, "Priya Shah", 1), email: "priya@lumen.example", status: "customer" },
  ],
  deals: [
    deal(3, { name: "POS integration", stage: "proposal", value: 46_000 }),
    deal(4, { name: "Kiosk pilot", stage: "won", value: 12_000 }),
  ],
};

const note: TimelineEntry = {
  kind: "activity",
  by: PRIYA,
  id: 11,
  at: "2026-12-02T10:00:00Z",
  description: "Sent the contract",
  type: "email",
  follow_up_date: null,
  done: null,
  contact: { id: 7, name: "Jonas Weber" },
  deal: null,
};

function show(url: string, data: Record<string, unknown> = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/organizations" element={<p>The organizations list</p>} />
    </Routes>,
    { url, data },
  );
}

const loaded = (detail: OrganizationDetail, timeline: TimelineEntry[] = [note]) => ({
  '["organizations",1]': detail,
  '["organizations",1,"timeline"]': timeline,
});

describe("OrganizationPage (D9)", () => {
  it("says who added it and who last changed it, with short dates (R26)", () => {
    fakeApi();
    show("/organizations/1", loaded({ ...lumen, ...CHANGED }));
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByTestId("authors")).toHaveTextContent(
      "Added by Priya Shah on 1 DecLast changed by Sam Lee on 2 Dec",
    );
  });

  it("leaves out the second line while nobody has changed it since it was added", () => {
    fakeApi();
    show("/organizations/1", loaded({ ...lumen, ...UNCHANGED }));
    const authors = screen.getByTestId("authors");
    expect(authors).toHaveTextContent("Added by Priya Shah on 1 Dec");
    expect(authors).not.toHaveTextContent("Last changed");
  });

  it("shows the organization's details, contacts, deals and timeline", () => {
    fakeApi();
    show("/organizations/1", loaded(lumen));
    expect(screen.getByRole("heading", { level: 1, name: "Lumen Retail Co." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "lumen.example" })).toHaveAttribute(
      "href",
      "https://lumen.example",
    );
    expect(screen.getByText("Prefers email")).toBeInTheDocument();
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByText("1")).toBeInTheDocument();
    expect(within(details).getByText("$46,000")).toBeInTheDocument();

    const contacts = screen.getByRole("region", { name: "Contacts" });
    expect(within(contacts).getByText("2 contacts")).toBeInTheDocument();
    expect(within(contacts).getByRole("link", { name: "Jonas Weber" })).toHaveAttribute(
      "href",
      "/contacts/7",
    );
    expect(within(contacts).getByText("Head of IT")).toBeInTheDocument();
    expect(within(contacts).getByText("priya@lumen.example")).toBeInTheDocument();

    const deals = screen.getByRole("region", { name: "Deals" });
    expect(within(deals).getByRole("link", { name: "POS integration" })).toHaveAttribute(
      "href",
      "/deals/3",
    );
    expect(screen.getByText("Sent the contract")).toBeInTheDocument();
  });

  it("says when there are no contacts, deals or activity yet", () => {
    fakeApi();
    show(
      "/organizations/1",
      loaded({ ...lumen, website: null, notes: null, contacts: [], deals: [] }, []),
    );
    expect(
      screen.getByText("No contacts here yet. Add the people you deal with at Lumen Retail Co.."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No deals here yet. Add one to start tracking it."),
    ).toBeInTheDocument();
    expect(screen.getByText(/No activity yet/)).toBeInTheDocument();
    expect(screen.getAllByText("Not set")).toHaveLength(2);
  });

  it("says the organization doesn't exist for an address that isn't a record", () => {
    fakeApi();
    show("/organizations/abc");
    expect(
      screen.getByRole("heading", { name: "This organization doesn't exist" }),
    ).toBeInTheDocument();
  });

  it("says the organization doesn't exist once it has been deleted", async () => {
    fakeApi({ "GET /organizations/2": { status: 404, body: { detail: "Not found" } } });
    show("/organizations/2");
    expect(
      await screen.findByRole("heading", { name: "This organization doesn't exist" }),
    ).toBeInTheDocument();
  });

  it("shows loading, then why the organization couldn't load", async () => {
    fakeApi({ "GET /organizations/1": { status: 500, body: { detail: "The database is busy" } } });
    show("/organizations/1");
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
  });

  it("says why the timeline couldn't load", async () => {
    fakeApi({
      "GET /organizations/1/timeline": { status: 500, body: { detail: "Timeline unavailable" } },
    });
    show("/organizations/1", { '["organizations",1]': lumen });
    expect(await screen.findByRole("alert")).toHaveTextContent("Timeline unavailable");
  });

  it("opens the forms to edit it and to add a contact or a deal", async () => {
    fakeApi();
    show("/organizations/1", loaded(lumen));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    let dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    dialog = await screen.findByRole("dialog", { name: "New contact" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  });

  it("goes back to the list after deleting it", async () => {
    const api = fakeApi({
      "GET /organizations/1/delete-impact": { body: { contacts: 2, deals: 2 } },
      "DELETE /organizations/1": { status: 204 },
      "GET /meta": { body: { today: "2026-12-03", stages: [], statuses: [], activity_types: [] } },
    });
    show("/organizations/1", loaded(lumen));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete Lumen Retail Co.?" });
    await within(confirm).findByText(/will be kept, with no organization/);
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("The organizations list")).toBeInTheDocument();
    await api.sent("DELETE", "/organizations/1");
  });
});
