import { describe, expect, it } from "vitest";
import type { Deal, Stage } from "../api/types";
import { deal } from "../test/factories";
import {
  applyMove,
  columnTotals,
  groupIntoColumns,
  isShownOnBoard,
  pipelineTotals,
  serverIndex,
} from "./pipeline";

const TODAY = "2026-12-03";

function d(id: number, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  return deal(id, { stage, position, ...extra });
}

const ids = (list: Deal[]) => list.map((x) => x.id);

describe("grouping deals into columns (R18)", () => {
  it("puts each deal in its stage's column, in position order", () => {
    const columns = groupIntoColumns(
      [d(1, "new", 2), d(2, "new", 0), d(3, "proposal", 0), d(4, "new", 1)],
      TODAY,
    );
    expect(ids(columns.new)).toEqual([2, 4, 1]);
    expect(ids(columns.proposal)).toEqual([3]);
    expect(columns.qualified).toEqual([]);
  });

  it("shows Won and Lost deals closed in the last 90 days only (concern 6)", () => {
    expect(isShownOnBoard(d(1, "won", 0, { close_date: "2026-09-04" }), TODAY)).toBe(true); // 90 days ago
    expect(isShownOnBoard(d(2, "won", 0, { close_date: "2026-09-03" }), TODAY)).toBe(false); // 91 days ago
    expect(isShownOnBoard(d(3, "lost", 0, { close_date: "2026-01-10" }), TODAY)).toBe(false);
    expect(isShownOnBoard(d(4, "negotiation", 0, { close_date: "2025-01-10" }), TODAY)).toBe(true);
  });
});

describe("totals (R9), matching the backend's test_r9_pipeline_by_stage", () => {
  const deals = [
    d(1, "new", 0, { value: 18_000, probability: 10 }),
    d(2, "new", 1, { value: 9_500, probability: 10 }),
    d(3, "qualified", 0, { value: 36_000, probability: 20 }),
    d(4, "proposal", 0, { value: 74_000, probability: 40 }),
    d(5, "negotiation", 0, { value: 96_000, probability: 60 }),
    d(6, "negotiation", 1, { value: 41_000, probability: 75 }),
    d(7, "won", 0, { value: 50_000, probability: 100, close_date: TODAY }),
    d(8, "lost", 0, { value: 25_000, probability: 0, close_date: TODAY }),
  ];

  it("adds up each open stage and the whole open pipeline", () => {
    const { byStage, total } = pipelineTotals(deals);
    expect(Object.keys(byStage)).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(byStage.new).toEqual({ count: 2, value: 27_500, expected: 2_750 });
    expect(byStage.negotiation!.expected).toBe(57_600 + 30_750);
    expect(total.value).toBe(274_500);
    expect(total.expected).toBe(127_900);
  });

  it("adds up a single column", () => {
    expect(columnTotals(deals.filter((x) => x.stage === "won"))).toEqual({
      count: 1,
      value: 50_000,
      expected: 50_000,
    });
  });
});

describe("moving a deal (R7, R18)", () => {
  const board = [
    d(1, "new", 0, { value: 10_000, probability: 10 }),
    d(2, "new", 1, { value: 20_000, probability: 10 }),
    d(3, "new", 2, { value: 30_000, probability: 15 }),
    d(4, "qualified", 0, { value: 40_000, probability: 20 }),
    d(5, "qualified", 1, { value: 50_000, probability: 20, close_date: "2026-11-01" }),
  ];

  it("moves within a column and renumbers it", () => {
    const after = groupIntoColumns(applyMove(board, 3, "new", 0, TODAY), TODAY);
    expect(ids(after.new)).toEqual([3, 1, 2]);
    expect(after.new.map((x) => x.position)).toEqual([0, 1, 2]);
    expect(after.new[0].probability).toBe(15); // same stage: probability kept
  });

  it("moves between columns with the new stage's usual probability, renumbering both", () => {
    const moved = applyMove(board, 1, "qualified", 1, TODAY);
    const after = groupIntoColumns(moved, TODAY);
    expect(ids(after.new)).toEqual([2, 3]);
    expect(after.new.map((x) => x.position)).toEqual([0, 1]);
    expect(ids(after.qualified)).toEqual([4, 1, 5]);
    expect(after.qualified.map((x) => x.position)).toEqual([0, 1, 2]);
    const deal1 = moved.find((x) => x.id === 1)!;
    expect(deal1.probability).toBe(20);
    expect(deal1.expected_revenue).toBe(2_000);
    expect(deal1.furthest_stage).toBe("qualified");
  });

  it("changes the totals at once", () => {
    const before = pipelineTotals(board);
    const after = pipelineTotals(applyMove(board, 2, "won", 0, TODAY));
    expect(after.total.value).toBe(before.total.value - 20_000);
    expect(after.byStage.new!.count).toBe(2);
  });

  it("sets the close date to today on Won, and a late deal is no longer late once won", () => {
    const won = applyMove(board, 5, "won", 0, TODAY).find((x) => x.id === 5)!;
    expect(won.close_date).toBe(TODAY);
    expect(won.probability).toBe(100);
    expect(won.is_late).toBe(false);
    const back = applyMove(board, 5, "new", 0, TODAY).find((x) => x.id === 5)!;
    expect(back.close_date).toBe("2026-11-01");
    expect(back.is_late).toBe(true);
  });

  it("is put back by keeping the deals from before the move", () => {
    const before = structuredClone(board);
    const moved = applyMove(board, 1, "qualified", 0, TODAY);
    expect(board).toEqual(before); // the original list is untouched, so it can be restored
    expect(moved).not.toEqual(before);
  });

  it("turns a place among the Won deals shown into the place in the full column", () => {
    const deals = [
      d(10, "won", 0, { close_date: "2026-12-01" }),
      d(11, "won", 1, { close_date: "2026-06-01" }), // older than 90 days: hidden
      d(12, "won", 2, { close_date: "2026-11-20" }),
      d(13, "won", 3, { close_date: "2026-01-01" }), // hidden
      d(1, "new", 0),
    ];
    expect(serverIndex(deals, 1, "won", 0, TODAY)).toBe(0);
    expect(serverIndex(deals, 1, "won", 1, TODAY)).toBe(2); // before deal 12
    expect(serverIndex(deals, 1, "won", 2, TODAY)).toBe(3); // just after deal 12
    expect(serverIndex(deals, 1, "new", 0, TODAY)).toBe(0); // empty column once deal 1 leaves
  });
});
