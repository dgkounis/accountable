import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DealsWonBars } from "./DealsWonBars";
import { Funnel, carriedOn } from "./Funnel";
import { Measured } from "./Measured";
import { monthInitial, monthLong, monthName, monthRange } from "./months";
import { RevenueLine } from "./RevenueLine";

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}-01`,
  revenue_won: i * 10_000,
  deals_won: i % 3,
}));

const steps = [
  { stage: "new" as const, count: 40, value: 2_000_000 },
  { stage: "qualified" as const, count: 30, value: 1_000_000 },
  { stage: "proposal" as const, count: 0, value: 0 },
  { stage: "negotiation" as const, count: 0, value: 0 },
  { stage: "won" as const, count: 10, value: 500_000 },
];

let width = 600;

beforeEach(() => {
  width = 600;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ width, height: 240, left: 0, top: 0, right: width, bottom: 240 }) as DOMRect,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Measured (risk 6)", () => {
  it("draws nothing until its box has a width", () => {
    width = 0;
    render(
      <Measured height={100} label="Empty chart">
        {() => <p>drawn</p>}
      </Measured>,
    );
    expect(screen.getByRole("img", { name: "Empty chart" })).toBeEmptyDOMElement();
  });

  it("draws at the box's width and follows it when the box resizes", () => {
    let resize = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const { unmount } = render(
      <Measured height={100} label="Sized chart">
        {(w) => <p>{w} wide</p>}
      </Measured>,
    );
    expect(screen.getByText("600 wide")).toBeInTheDocument();
    width = 420.7;
    act(() => resize());
    expect(screen.getByText("420 wide")).toBeInTheDocument();
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});

describe("the dashboard charts (D7)", () => {
  it("draws revenue won by month", () => {
    const { container } = render(<RevenueLine months={months} />);
    expect(screen.getByRole("img", { name: "Revenue won by month" })).toBeInTheDocument();
    expect(container.querySelector(".recharts-area")).not.toBeNull();
    expect(screen.getByText("Jan")).toBeInTheDocument();
  });

  it("draws deals won by month, a bar for each month", () => {
    const { container } = render(<DealsWonBars months={months} />);
    expect(screen.getByRole("img", { name: "Deals won by month" })).toBeInTheDocument();
    expect(container.querySelectorAll(".recharts-bar-rectangle").length).toBeGreaterThan(0);
    expect(screen.getAllByText("J").length).toBeGreaterThan(0);
  });

  it("draws deals won when a month has many deals", () => {
    const busy = months.map((m, i) => ({ ...m, deals_won: i * 3 }));
    const { container } = render(<DealsWonBars months={busy} />);
    expect(container.querySelectorAll(".recharts-bar-rectangle").length).toBeGreaterThan(0);
  });
});

describe("chart tooltips (D7)", () => {
  const hover = (container: HTMLElement) => {
    const chart = container.querySelector(".recharts-wrapper")!;
    fireEvent.mouseEnter(chart, { clientX: 300, clientY: 100 });
    fireEvent.mouseMove(chart, { clientX: 310, clientY: 100 });
  };

  it("shows a month's deals and revenue over the bars", async () => {
    const { container } = render(<DealsWonBars months={months} />);
    hover(container);
    const tip = await screen.findByText("July 2026");
    expect(tip.parentElement).toHaveTextContent("0 deals won");
    expect(tip.parentElement).toHaveTextContent("$60,000");
  });

  it("shows a month's revenue and deals over the line", async () => {
    const { container } = render(<RevenueLine months={months} />);
    hover(container);
    const tip = await screen.findByText(/^(June|July) 2026$/);
    expect(tip.parentElement).toHaveTextContent(/deals? won/);
  });
});

describe("the sales funnel (D7, concern 3)", () => {
  it("labels every stage with its value and deal count", () => {
    render(<Funnel steps={steps} />);
    expect(screen.getByText("New")).toBeInTheDocument();
    expect(screen.getByText("$2M")).toBeInTheDocument();
    expect(screen.getByText("40 deals")).toBeInTheDocument();
    expect(screen.getAllByText("0 deals")).toHaveLength(2);
  });

  it("shows the share carried on, but not out of an empty stage", () => {
    render(<Funnel steps={steps} />);
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(carriedOn(steps[0], steps[1])).toBe(50);
    expect(carriedOn(steps[2], steps[3])).toBeNull();
  });

  it("shows a card for the stage under the pointer", () => {
    const { container } = render(<Funnel steps={steps} />);
    const won = container.querySelector('[data-stage="won"]')!;
    fireEvent.mouseEnter(won);
    expect(screen.getByText("10 deals reached this stage")).toBeInTheDocument();
    expect(screen.getByText("$500,000")).toBeInTheDocument();
    fireEvent.mouseLeave(won);
    expect(screen.queryByText("10 deals reached this stage")).toBeNull();
  });
});

describe("month labels", () => {
  it("names months short, long and by initial", () => {
    expect(monthName("2026-03-01")).toBe("Mar");
    expect(monthLong("2026-03-01")).toBe("March 2026");
    expect(monthInitial("2026-03-01")).toBe("M");
  });

  it("gives the year, or both ends when the months cross a year", () => {
    expect(monthRange(months)).toBe("2026");
    expect(monthRange([{ month: "2026-02-01" }, { month: "2027-01-01" }])).toBe(
      "Feb 2026 to Jan 2027",
    );
    expect(monthRange([])).toBe("");
  });
});
