import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { lastLocation, renderWithProviders } from "../test/render";
import { DataTable, type Column } from "./DataTable";

interface Row {
  id: number;
  name: string;
  value: number;
}

const rows: Row[] = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1,
  name: i === 0 ? "Acme Logistics" : `Company ${String(i + 1).padStart(2, "0")}`,
  value: (i * 37) % 100,
}));

const columns: Column<Row>[] = [
  { id: "name", accessorFn: (r) => r.name, header: "Name", sortFn: "text" },
  {
    id: "value",
    accessorFn: (r) => r.value,
    header: "Value",
    sortFn: "basic",
    meta: { numeric: true },
  },
];

function setup(url = "/organizations") {
  return renderWithProviders(
    <DataTable
      label="Test table"
      noun="things"
      data={rows}
      columns={columns}
      searchText={(r) => r.name}
      searchPlaceholder="Search"
      defaultSort={{ id: "name", desc: false }}
      rowHref={(r) => `/things/${r.id}`}
    />,
    { url },
  );
}

const bodyNames = () =>
  within(screen.getAllByRole("rowgroup")[1])
    .getAllByRole("row")
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

describe("DataTable (R14)", () => {
  it("shows 25 rows a page and the row count", async () => {
    setup();
    expect(bodyNames()).toHaveLength(25);
    expect(screen.getByTestId("row-count")).toHaveTextContent("Showing 1 to 25 of 60");
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByTestId("row-count")).toHaveTextContent("Showing 26 to 50 of 60");
    expect(lastLocation).toContain("page=2");
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByTestId("row-count")).toHaveTextContent("Showing 51 to 60 of 60");
  });

  it("searches as you type, ignoring case", async () => {
    setup();
    await userEvent.type(screen.getByRole("searchbox"), "ACME");
    expect(bodyNames()).toEqual(["Acme Logistics"]);
    expect(lastLocation).toContain("q=ACME");
  });

  it("says when nothing matches and clears the search", async () => {
    setup();
    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText(/No matches for/)).toHaveTextContent("No matches for ‘zzz’");
    await userEvent.click(screen.getByRole("button", { name: /Clear search/ }));
    expect(bodyNames()).toHaveLength(25);
  });

  it("sorts by a heading in both directions", async () => {
    setup();
    expect(bodyNames()[0]).toBe("Acme Logistics");
    await userEvent.click(screen.getByRole("button", { name: /Name/ }));
    expect(bodyNames()[0]).toBe("Company 60");
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await userEvent.click(screen.getByRole("button", { name: /Value/ }));
    const values = within(screen.getAllByRole("rowgroup")[1])
      .getAllByRole("row")
      .map((row) => Number(within(row).getAllByRole("cell")[1].textContent));
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(lastLocation).toContain("sort=value");
    expect(lastLocation).toContain("dir=asc");
    await userEvent.click(screen.getByRole("button", { name: /Value/ }));
    expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
  });

  it("reads its search, sort and page from the URL", () => {
    setup("/organizations?q=company&sort=name&dir=desc&page=2");
    expect(screen.getByRole("searchbox")).toHaveValue("company");
    expect(screen.getByTestId("row-count")).toHaveTextContent("Showing 26 to 50 of 59");
    expect(bodyNames()[0]).toBe("Company 35");
  });

  it("falls back to the default sort when the URL names a column that doesn't exist", () => {
    setup("/organizations?sort=bogus&dir=desc");
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    expect(bodyNames()[0]).toBe("Acme Logistics");
  });

  it("opens the record when a row is clicked", async () => {
    setup();
    await userEvent.click(screen.getByText("Acme Logistics"));
    expect(lastLocation).toBe("/things/1");
  });
});
