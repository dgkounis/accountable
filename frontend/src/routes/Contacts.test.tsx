import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Contact } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { contact } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { Contacts } from "./Contacts";

afterEach(() => vi.unstubAllGlobals());

const priya: Contact = {
  ...contact(1, "Priya Shah", 4),
  organization_name: "Lumen Retail Co.",
  status: "customer",
  email: "priya@lumen.example",
  phone: "555-0100",
  job_title: "Buyer",
};
const jonas: Contact = { ...contact(2, "Jonas Weber"), status: "lead" };

function show(contacts: Contact[], url = "/contacts") {
  fakeApi({ "GET /contacts/2/delete-impact": { body: { activities: 2, deals: 1 } } });
  return renderWithProviders(<Contacts />, { url, data: { '["contacts"]': contacts } });
}

const rows = () => screen.getAllByRole("row").slice(1);

describe("Contacts (R14, R15)", () => {
  it("lists each contact with their organization, or None", () => {
    show([priya, jonas]);
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Lumen Retail Co." })).toHaveAttribute(
      "href",
      "/organizations/4",
    );
    const jonasRow = screen.getByRole("link", { name: "Jonas Weber" }).closest("tr")!;
    expect(within(jonasRow).getByText("None")).toBeInTheDocument();
    expect(screen.getByText("555-0100")).toBeInTheDocument();
  });

  it("sorts by status, organization, job title, email and phone", async () => {
    show([priya, jonas]);
    const firstName = () =>
      within(screen.getAllByRole("row")[1]).getAllByRole("link")[0].textContent;
    const sortBy = async (heading: string, first: string) => {
      await userEvent.click(screen.getByRole("button", { name: heading }));
      expect(firstName()).toBe(first);
    };
    await sortBy("Status", "Jonas Weber");
    await sortBy("Organization", "Priya Shah");
    await sortBy("Job title", "Priya Shah");
    await sortBy("Email", "Priya Shah");
    await sortBy("Phone", "Priya Shah");
  });

  it("counts each status and filters by it", async () => {
    show([priya, jonas]);
    const filter = screen.getByRole("group", { name: "Filter by status" });
    const all = within(filter).getByRole("button", { name: /All/ });
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(all).toHaveTextContent("2");
    await userEvent.click(within(filter).getByRole("button", { name: /Customers/ }));
    expect(within(filter).getByRole("button", { name: /Customers/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(rows()).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Priya Shah" })).toBeInTheDocument();
    await userEvent.click(all);
    expect(rows()).toHaveLength(2);
  });

  it("starts with the status from the address", () => {
    show([priya, jonas], "/contacts?status=lead");
    expect(rows()).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Jonas Weber" })).toBeInTheDocument();
  });

  it("says so when no contact has the chosen status", () => {
    show([jonas], "/contacts?status=qualified");
    expect(screen.getByText("No contacts with this status yet.")).toBeInTheDocument();
  });

  it("invites adding the first contact when there are none", async () => {
    show([]);
    expect(screen.getByText("No contacts yet. Add the people you deal with.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: /New contact/ });
    await userEvent.click(buttons[buttons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  });

  it("shows loading, then why the list couldn't load", async () => {
    fakeApi({ "GET /contacts": { status: 500, body: { detail: "The database is busy" } } });
    renderWithProviders(<Contacts />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
  });

  it("opens the form for a new contact from the header", async () => {
    show([priya]);
    await userEvent.click(screen.getByRole("button", { name: "New contact" }));
    const dialog = await screen.findByRole("dialog", { name: "New contact" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("edits and deletes a row from its actions menu", async () => {
    show([priya, jonas]);
    await userEvent.click(screen.getByRole("button", { name: "Actions for Priya Shah" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const form = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(within(form).getByDisplayValue("Priya Shah")).toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));

    await userEvent.click(screen.getByRole("button", { name: "Actions for Jonas Weber" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete Jonas Weber?" });
    expect(
      await within(confirm).findByText(/This also deletes 2 activities logged on Jonas Weber/),
    ).toBeInTheDocument();
    await userEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
