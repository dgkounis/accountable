import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../api/types";
import { NewDealProvider } from "../components/NewDeal";
import { fakeApi } from "../test/fakeApi";
import { deal } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { Pipeline } from "./Pipeline";

afterEach(() => vi.unstubAllGlobals());

const TODAY = "2026-12-03";
const META = { today: TODAY, stages: [], statuses: [], activity_types: [] };

const DEALS: Deal[] = [
  deal(1, { name: "POS integration", stage: "proposal", value: 40_000, probability: 40 }),
  deal(2, { name: "Kiosk pilot", stage: "proposal", value: 10_000, probability: 40, position: 1 }),
  deal(3, { name: "Loyalty app", stage: "new", value: 20_000, probability: 10 }),
  deal(4, {
    name: "Old win",
    stage: "won",
    value: 5_000,
    probability: 100,
    close_date: "2025-01-10",
  }),
  deal(5, { name: "Fresh win", stage: "won", value: 8_000, probability: 100, close_date: TODAY }),
];

function show(deals: Deal[] = DEALS) {
  return renderWithProviders(
    <NewDealProvider>
      <Routes>
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/deals/:id" element={<p>A deal page</p>} />
      </Routes>
    </NewDealProvider>,
    { url: "/pipeline", data: { '["deals"]': deals, '["meta"]': META } },
  );
}

const column = (stage: string) => screen.getByTestId(`column-${stage}`);

function rect(left: number, top: number, width: number, height: number): DOMRect {
  const box = { x: left, y: top, left, top, width, height, right: left + width };
  return { ...box, bottom: top + height, toJSON: () => box };
}

const COLUMN = "section[data-testid^='column-']";
const CARD = "[data-testid='deal-card']";

/** Where a card sits: its column 300 px from the last, and 120 px below the card above it. */
function cardRect(card: Element): DOMRect {
  const columnEl = card.closest(COLUMN)!;
  const left = [...document.querySelectorAll(COLUMN)].indexOf(columnEl) * 300;
  const index = [...columnEl.querySelectorAll(CARD)].indexOf(card);
  return rect(left + 10, 100 + index * 120, 260, 100);
}

/**
 * jsdom has no layout, so give the board one for dragging: columns side by side and cards
 * stacked in each. The lifted copy of a dragged card starts where the card itself sits.
 */
function layOutBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const columnEl = this.closest(COLUMN);
    const card = this.closest(CARD);
    if (!columnEl) {
      const dragged = document.querySelector(`${CARD}.placeholder`);
      return card && dragged ? cardRect(dragged) : rect(0, 0, 0, 0);
    }
    const left = [...document.querySelectorAll(COLUMN)].indexOf(columnEl) * 300;
    const cards = columnEl.querySelectorAll(CARD).length;
    if (this === columnEl) return rect(left, 0, 280, 220 + cards * 120);
    return card ? cardRect(card) : rect(left, 0, 280, 60);
  });
}

afterEach(() => vi.restoreAllMocks());

describe("Pipeline (R9, R18, D8)", () => {
  it("adds up the open pipeline above the board", () => {
    fakeApi();
    show();
    expect(screen.getByTestId("board-open-value")).toHaveTextContent("$70,000");
    expect(screen.getByTestId("board-expected")).toHaveTextContent("$22,000");
  });

  it("puts each deal in its stage's column, in order, with the column's totals", () => {
    fakeApi();
    show();
    const proposal = column("proposal");
    expect(within(proposal).getByTestId("column-count")).toHaveTextContent("2");
    expect(within(proposal).getByTestId("column-value")).toHaveTextContent("$50,000");
    expect(within(proposal).getByTestId("column-expected")).toHaveTextContent("$20,000");
    expect(
      within(proposal)
        .getAllByTestId("deal-card")
        .map((c) => c.dataset.dealId),
    ).toEqual(["1", "2"]);
    expect(within(column("qualified")).getByTestId("column-count")).toHaveTextContent("0");
  });

  it("shows only the last 90 days in Won, with a link to older deals", () => {
    fakeApi();
    show();
    const won = column("won");
    expect(within(won).getAllByTestId("deal-card")).toHaveLength(1);
    expect(within(won).getByText("Fresh win")).toBeInTheDocument();
    expect(within(won).getByText("Last 90 days")).toBeInTheDocument();
    expect(
      within(won).getByRole("link", { name: "Older deals in the Deals table" }),
    ).toHaveAttribute("href", "/deals");
    expect(within(won).queryByRole("button", { name: /Add deal/ })).toBeNull();
  });

  it("opens a deal's page when its card is clicked", async () => {
    fakeApi();
    show();
    await userEvent.click(within(column("new")).getByTestId("deal-card"));
    expect(await screen.findByText("A deal page")).toBeInTheDocument();
  });

  it("opens the new deal form from a column's Add deal", async () => {
    fakeApi();
    show();
    await userEvent.click(within(column("qualified")).getByRole("button", { name: "Add deal" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByLabelText("Stage")).toHaveValue("qualified");
  });

  it("picks a card up from the keyboard and puts it back on Escape, without saving", async () => {
    const api = fakeApi();
    show();
    const card = within(column("new")).getByTestId("deal-card");
    card.focus();
    await userEvent.keyboard(" ");
    expect(await screen.findAllByText("Loyalty app")).toHaveLength(2);
    await userEvent.keyboard("{Escape}");
    expect(screen.getAllByText("Loyalty app")).toHaveLength(1);
    expect(api.calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  it("saves nothing when a card is dropped where it was", async () => {
    const api = fakeApi();
    show();
    within(column("new")).getByTestId("deal-card").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard(" ");
    expect(screen.getAllByText("Loyalty app")).toHaveLength(1);
    expect(api.calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  it("moves a card to the next column from the keyboard and saves the move", async () => {
    layOutBoard();
    const api = fakeApi({ "POST /deals/3/move": { body: DEALS[2] } });
    show();
    within(column("new")).getByTestId("deal-card").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    expect(await within(column("qualified")).findByText("Loyalty app")).toBeInTheDocument();
    await userEvent.keyboard(" ");
    expect(await api.sent("POST", "/deals/3/move")).toEqual({ stage: "qualified", index: 0 });
    expect(within(column("qualified")).getByTestId("column-count")).toHaveTextContent("1");
    expect(within(column("new")).getByTestId("column-count")).toHaveTextContent("0");
  });

  it("moves a card lower in its own column from the keyboard", async () => {
    layOutBoard();
    const api = fakeApi({ "POST /deals/1/move": { body: DEALS[0] } });
    show();
    within(column("proposal")).getAllByTestId("deal-card")[0].focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard(" ");
    expect(await api.sent("POST", "/deals/1/move")).toEqual({ stage: "proposal", index: 1 });
    expect(
      within(column("proposal"))
        .getAllByTestId("deal-card")
        .map((c) => c.dataset.dealId),
    ).toEqual(["2", "1"]);
  });

  it("puts a card back when its move can't be saved", async () => {
    layOutBoard();
    const api = fakeApi({
      "POST /deals/3/move": { status: 500, body: { detail: "The database is busy" } },
    });
    show();
    within(column("new")).getByTestId("deal-card").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(" ");
    await api.sent("POST", "/deals/3/move");
    expect(await within(column("new")).findByText("Loyalty app")).toBeInTheDocument();
    expect(within(column("qualified")).queryByText("Loyalty app")).toBeNull();
  });

  it("shows loading, then why the deals couldn't load", async () => {
    fakeApi({ "GET /deals": { status: 500, body: { detail: "The database is busy" } } });
    renderWithProviders(<Pipeline />);
    expect(screen.getByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is busy");
    expect(screen.getByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
  });
});
