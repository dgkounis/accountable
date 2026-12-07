import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchResults } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { lastLocation, renderWithProviders } from "../test/render";
import { SearchBox } from "./SearchBox";

afterEach(() => vi.unstubAllGlobals());

const NONE: SearchResults = { organizations: [], contacts: [], deals: [] };

const ACME: SearchResults = {
  organizations: [{ id: 1, name: "Acme Logistics", industry: "Logistics" }],
  contacts: Array.from({ length: 6 }, (_, i) => ({
    id: 10 + i,
    name: `Acme Buyer ${i + 1}`,
    organization_name: i === 0 ? "Acme Logistics" : null,
  })),
  deals: [
    { id: 3, name: "Fleet for ACME", stage: "proposal", organization_name: "Acme Logistics" },
  ],
};

const box = () =>
  screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });

function show(
  routes: Record<string, { body: SearchResults }> = { "GET /search?q=acme": { body: ACME } },
) {
  fakeApi(routes);
  return renderWithProviders(
    <>
      <SearchBox />
      <input aria-label="Another field" />
    </>,
  );
}

describe("the search box (R29, D15)", () => {
  it("is a combobox with a placeholder and no spell check, closed until there is text", () => {
    show();
    expect(box()).toHaveAttribute("placeholder", "Search");
    expect(box()).toHaveAttribute("spellcheck", "false");
    expect(box()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("groups the results under their headings, with the matching part in semibold", async () => {
    show();
    await userEvent.type(box(), "acme");
    const panel = await screen.findByRole("listbox", { name: "Search results" });
    expect(box()).toHaveAttribute("aria-expanded", "true");
    const groups = within(panel).getAllByRole("group");
    expect(groups.map((g) => g.firstChild?.textContent)).toEqual([
      "Organizations",
      "Contacts",
      "Deals",
    ]);
    const org = within(groups[0]).getByRole("option");
    expect(org).toHaveTextContent("Acme LogisticsLogistics");
    expect(within(org).getByText("Acme", { selector: "strong" })).toBeInTheDocument();
    const deal = within(groups[2]).getByRole("option");
    expect(within(deal).getByText("ACME", { selector: "strong" })).toBeInTheDocument();
    expect(deal).toHaveTextContent("Proposal");
  });

  it("shows at most 5 of a group, then a link that searches its whole table", async () => {
    show();
    await userEvent.type(box(), "acme");
    const contacts = within(await screen.findByRole("listbox")).getAllByRole("group")[1];
    const options = within(contacts).getAllByRole("option");
    expect(options).toHaveLength(6);
    expect(options[5]).toHaveTextContent("Search all contacts for 'acme'");
    await userEvent.click(options[5]);
    expect(lastLocation).toBe("/contacts?q=acme");
  });

  it("opens a record when a result is chosen, and empties the box", async () => {
    show();
    await userEvent.type(box(), "acme");
    await userEvent.click(await screen.findByRole("option", { name: /Fleet for ACME/ }));
    expect(lastLocation).toBe("/deals/3");
    expect(box()).toHaveValue("");
  });

  it("says when nothing matches", async () => {
    show({ "GET /search?q=zzz": { body: NONE } });
    await userEvent.type(box(), "zzz");
    expect(await screen.findByText("No matches for 'zzz'")).toBeInTheDocument();
  });

  it("closes the panel when the box is emptied", async () => {
    show();
    await userEvent.type(box(), "acme");
    await screen.findByRole("listbox");
    await userEvent.clear(box());
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("keeps the last results on screen while new ones load", async () => {
    show();
    await userEvent.type(box(), "acme");
    await screen.findByRole("option", { name: /Fleet for ACME/ });
    await userEvent.type(box(), "x");
    expect(screen.getByRole("option", { name: /Fleet for ACME/ })).toBeInTheDocument();
  });
});

describe("the search box's keyboard (R29)", () => {
  it("moves to the box with / from outside a field, but not from inside one", async () => {
    show();
    await userEvent.keyboard("/");
    expect(box()).toHaveFocus();
    expect(box()).toHaveValue("");

    const other = screen.getByLabelText("Another field");
    await userEvent.click(other);
    await userEvent.keyboard("/");
    expect(other).toHaveFocus();
    expect(other).toHaveValue("/");
  });

  it("moves through the results with the arrow keys and opens one with Enter", async () => {
    show();
    await userEvent.type(box(), "acme");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const second = screen.getAllByRole("option")[1];
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(box()).toHaveAttribute("aria-activedescendant", second.id);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getAllByRole("option").at(-1)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(lastLocation).toBe("/organizations/1");
  });

  it("closes the results with Escape, and opens them again with an arrow key", async () => {
    show();
    await userEvent.type(box(), "acme");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(box()).toHaveValue("acme");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("does nothing with Enter before a result is picked", async () => {
    show();
    await userEvent.type(box(), "acme");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Enter}");
    expect(lastLocation).toBe("/");
  });
});
