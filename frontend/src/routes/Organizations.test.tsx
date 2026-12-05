import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Organization } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { org } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { Organizations } from "./Organizations";

afterEach(() => vi.unstubAllGlobals());

const lumen: Organization = {
  ...org(1, "Lumen Retail Co.", "Retail"),
  website: "https://lumen.example",
  contact_count: 3,
  open_deal_count: 2,
  open_value: 46_000,
};

function show(organizations: Organization[]) {
  fakeApi({ "GET /organizations/1/delete-impact": { body: { contacts: 3, deals: 2 } } });
  return renderWithProviders(<Organizations />, {
    data: { '["organizations"]': organizations },
  });
}

describe("Organizations (R14)", () => {
  it("lists each organization with its link, website and figures", () => {
    show([lumen, org(2, "Northwind")]);
    const table = screen.getByRole("table");
    expect(within(table).getByRole("link", { name: "Lumen Retail Co." })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(table).getByRole("link", { name: "lumen.example" })).toHaveAttribute(
      "href",
      "https://lumen.example",
    );
    expect(within(table).getByText("$46,000")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: "Northwind" })).toBeInTheDocument();
  });

  it("sorts by industry, website, contacts, open deals and open value", async () => {
    show([lumen, { ...org(2, "Northwind", "Freight"), contact_count: 9 }]);
    const firstName = () =>
      within(screen.getAllByRole("row")[1]).getAllByRole("link")[0].textContent;
    const sortBy = async (heading: string, first: string) => {
      await userEvent.click(screen.getByRole("button", { name: heading }));
      expect(firstName()).toBe(first);
    };
    await sortBy("Industry", "Northwind");
    await sortBy("Website", "Lumen Retail Co.");
    await sortBy("Contacts", "Lumen Retail Co.");
    await sortBy("Open deals", "Northwind");
    await sortBy("Open value", "Northwind");
  });

  it("shows loading until the list arrives", () => {
    fakeApi({});
    renderWithProviders(<Organizations />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
  });

  it("says why the list couldn't load", async () => {
    fakeApi({ "GET /organizations": { status: 500, body: { detail: "The database is busy" } } });
    renderWithProviders(<Organizations />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("invites adding the first organization when there are none", async () => {
    show([]);
    expect(screen.getByText(/No organizations yet/)).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: /New organization/ });
    await userEvent.click(buttons[buttons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  });

  it("opens the form for a new organization from the header", async () => {
    show([lumen]);
    await userEvent.click(screen.getByRole("button", { name: "New organization" }));
    const dialog = await screen.findByRole("dialog", { name: "New organization" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("edits a row from its actions menu", async () => {
    show([lumen]);
    await userEvent.click(screen.getByRole("button", { name: "Actions for Lumen Retail Co." }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    expect(within(dialog).getByDisplayValue("Lumen Retail Co.")).toBeInTheDocument();
  });

  it("asks before deleting a row, with what happens to its records", async () => {
    show([lumen]);
    await userEvent.click(screen.getByRole("button", { name: "Actions for Lumen Retail Co." }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Lumen Retail Co.?" });
    expect(
      await within(dialog).findByText(/Its 3 contacts and 2 deals will be kept/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
