import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi } from "../test/fakeApi";
import { lastLocation, renderWithProviders } from "../test/render";
import { LateTag, StageChip, StageDot, StatusChip } from "./Chips";
import { NewDealProvider, useNewDeal } from "./NewDeal";
import { PageHeader } from "./PageHeader";
import { Details, RecordHeader, idParam } from "./RecordLayout";
import { Empty, LoadError, Loading } from "./States";
import { TopBar } from "./TopBar";

afterEach(() => vi.unstubAllGlobals());

describe("chips (D4)", () => {
  it("names stages and statuses in words, so color is never the only cue", () => {
    renderWithProviders(
      <>
        <StageChip stage="negotiation" />
        <StatusChip status="customer" />
        <LateTag />
        <StageDot stage="won" />
      </>,
    );
    expect(screen.getByText("Negotiation")).toHaveClass("chip");
    expect(screen.getByText("Customer")).toHaveClass("chip");
    expect(screen.getByText("Late")).toBeInTheDocument();
  });
});

describe("page states", () => {
  it("says it's loading", () => {
    renderWithProviders(<Loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
  });

  it("shows why a page couldn't load and loads it again on Try again", async () => {
    const { client } = renderWithProviders(
      <LoadError error={new Error("Couldn't reach Accountable.")} />,
    );
    const spy = vi.spyOn(client, "refetchQueries");
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't reach Accountable.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(spy).toHaveBeenCalledWith({ type: "active" });
  });

  it("shows an empty message with its action", () => {
    renderWithProviders(<Empty action={<button type="button">Add one</button>}>Nothing yet</Empty>);
    expect(screen.getByText("Nothing yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add one" })).toBeInTheDocument();
  });
});

describe("page headings", () => {
  it("shows the title with its actions", () => {
    renderWithProviders(
      <PageHeader title="Deals" eyebrow={<span>Sales</span>} actions={<button>New</button>}>
        <p>20 open</p>
      </PageHeader>,
    );
    expect(screen.getByRole("heading", { name: "Deals" })).toBeInTheDocument();
    expect(screen.getByText("20 open")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
  });

  it("leaves out the actions box when there are none", () => {
    const { container } = renderWithProviders(<PageHeader title="Pipeline" />);
    expect(container.querySelector(".actions")).toBeNull();
  });
});

describe("record pages (D9)", () => {
  it("has a back link and Edit and Delete buttons", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    renderWithProviders(
      <RecordHeader
        back="/deals"
        backLabel="Deals"
        title="Fleet tracking rollout"
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByRole("heading", { name: "Fleet tracking rollout" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("lists the details, saying when one isn't set", () => {
    renderWithProviders(
      <Details
        items={[
          ["Email", "priya@example.com"],
          ["Phone", null],
        ]}
      />,
    );
    expect(screen.getByText("priya@example.com")).toBeInTheDocument();
    expect(screen.getByText("Not set")).toBeInTheDocument();
  });

  it("reads a record's id from the address, and 0 for anything else", () => {
    expect(idParam("12")).toBe(12);
    expect(idParam("abc")).toBe(0);
    expect(idParam("-3")).toBe(0);
    expect(idParam("1.5")).toBe(0);
    expect(idParam(undefined)).toBe(0);
  });
});

describe("the top bar (R13, D5)", () => {
  it("links to every section and marks the one open", async () => {
    renderWithProviders(<TopBar />, { url: "/deals" });
    const nav = screen.getByRole("navigation", { name: "Sections" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Dashboard",
      "Pipeline",
      "Deals",
      "Contacts",
      "Organizations",
    ]);
    expect(within(nav).getByRole("link", { name: "Deals" })).toHaveClass("active");
    expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveClass("active");
    await userEvent.click(within(nav).getByRole("link", { name: "Pipeline" }));
    expect(lastLocation).toBe("/pipeline");
  });

  it("has the sections, the search box, New deal, then the user menu, on every page (R13)", async () => {
    fakeApi({ "GET /me": { body: { id: "user-priya", name: "Priya Shah", email: null } } });
    renderWithProviders(<TopBar />, { url: "/contacts/3" });
    const bar = screen.getByRole("banner");
    const order = [
      within(bar).getByRole("navigation", { name: "Sections" }),
      within(bar).getByRole("combobox", { name: "Search organizations, contacts and deals" }),
      within(bar).getByRole("button", { name: "New deal" }),
      await within(bar).findByRole("button", { name: "Account menu for Priya Shah" }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
    expect(within(bar).queryByRole("button", { name: "Dark mode" })).toBeNull();
    expect(within(bar).getAllByRole("link")).toHaveLength(6);
  });

  it("opens the new deal form from any page, and closes it again", async () => {
    fakeApi();
    renderWithProviders(
      <NewDealProvider>
        <TopBar />
      </NewDealProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "New deal" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByLabelText("Stage")).toHaveValue("new");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("starts a new deal in the stage it was opened from", async () => {
    fakeApi();
    function AddToProposal() {
      const newDeal = useNewDeal();
      return (
        <button type="button" onClick={() => newDeal("proposal")}>
          Add to Proposal
        </button>
      );
    }
    renderWithProviders(
      <NewDealProvider>
        <AddToProposal />
      </NewDealProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Add to Proposal" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByLabelText("Stage")).toHaveValue("proposal");
  });
});
