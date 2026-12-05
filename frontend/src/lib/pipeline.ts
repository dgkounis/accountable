/**
 * The pipeline board's logic (R9, R18): grouping deals into columns, the 90-day window on
 * Won and Lost, totals, and the move shown on screen before the server confirms it.
 *
 * The totals mirror `pipeline_by_stage` in backend/app/rules.py (risk 4).
 */
import { differenceInCalendarDays, parseISO } from "date-fns";
import type { Deal, Stage } from "../api/types";
import { FUNNEL_STAGES, STAGES, isOpen, usualProbability } from "./stages";

export const CLOSED_WINDOW_DAYS = 90;

export type Columns = Record<Stage, Deal[]>;

const byPosition = (a: Deal, b: Deal) => a.position - b.position || a.id - b.id;

/** Won and Lost show only deals closed in the last 90 days (concern 6). */
export function isShownOnBoard(deal: Deal, today: string): boolean {
  if (isOpen(deal.stage)) return true;
  if (!deal.close_date) return true;
  return differenceInCalendarDays(parseISO(today), parseISO(deal.close_date)) <= CLOSED_WINDOW_DAYS;
}

/** Every deal in its stage's column, in position order. */
export function groupAll(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((s) => [s.key, [] as Deal[]])) as Columns;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const s of STAGES) columns[s.key].sort(byPosition);
  return columns;
}

/** The columns as the board shows them. */
export function groupIntoColumns(deals: Deal[], today: string): Columns {
  return groupAll(deals.filter((d) => isShownOnBoard(d, today)));
}

/** Expected revenue in dollars: value times probability (R9). Exact to the cent, like the backend. */
export function expected(value: number, probability: number): number {
  return (value * probability) / 100;
}

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

export function columnTotals(deals: Deal[]): Totals {
  return deals.reduce(
    (t, d) => ({
      count: t.count + 1,
      value: t.value + d.value,
      expected: t.expected + expected(d.value, d.probability),
    }),
    { count: 0, value: 0, expected: 0 },
  );
}

/** Totals for each open stage and for the whole open pipeline (the summary above the board). */
export function pipelineTotals(deals: Pick<Deal, "stage" | "value" | "probability">[]) {
  const byStage = {} as Partial<Record<Stage, Totals>>;
  const total: Totals = { count: 0, value: 0, expected: 0 };
  for (const d of deals) {
    if (!isOpen(d.stage)) continue;
    const t = (byStage[d.stage] ??= { count: 0, value: 0, expected: 0 });
    const e = expected(d.value, d.probability);
    t.count += 1;
    t.value += d.value;
    t.expected += e;
    total.count += 1;
    total.value += d.value;
    total.expected += e;
  }
  return { byStage, total };
}

/**
 * Turn a place in a column as shown (Won and Lost hide older deals) into the place in the
 * full column that the server keeps. Dropping after the last card shown goes straight after it.
 */
export function serverIndex(
  allDeals: Deal[],
  dealId: number,
  stage: Stage,
  visibleIndex: number,
  today: string,
): number {
  const full = groupAll(allDeals.filter((d) => d.id !== dealId))[stage];
  const visible = full.filter((d) => isShownOnBoard(d, today));
  if (visible.length === 0) return 0;
  if (visibleIndex < visible.length) return full.indexOf(visible[visibleIndex]);
  return full.indexOf(visible[visible.length - 1]) + 1;
}

function advanceFurthest(furthest: Deal["furthest_stage"], stage: Stage): Deal["furthest_stage"] {
  const order = FUNNEL_STAGES.map((s) => s.key);
  const at = order.indexOf(stage);
  return at > order.indexOf(furthest) ? (stage as Deal["furthest_stage"]) : furthest;
}

/**
 * The deals after moving one to `index` (a server index) in `stage`, as the server will save
 * it (R7): a new stage brings its usual probability, Won and Lost set the close date to today,
 * and both columns are renumbered.
 */
export function applyMove(
  deals: Deal[],
  dealId: number,
  stage: Stage,
  index: number,
  today: string,
): Deal[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const stageChanged = moving.stage !== stage;
  const closeDate = stageChanged && !isOpen(stage) ? today : moving.close_date;
  const moved: Deal = {
    ...moving,
    stage,
    probability: stageChanged ? usualProbability(stage) : moving.probability,
    close_date: closeDate,
    furthest_stage: advanceFurthest(moving.furthest_stage, stage),
    is_late: isOpen(stage) && closeDate !== null && closeDate < today,
  };
  moved.expected_revenue = expected(moved.value, moved.probability);

  const columns = groupAll(deals.filter((d) => d.id !== dealId));
  const target = columns[stage];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, moved);
  const positions = new Map<number, number>();
  for (const s of new Set<Stage>([moving.stage, stage]))
    columns[s].forEach((d, i) => positions.set(d.id, i));

  return deals.map((d) => {
    const base = d.id === dealId ? moved : d;
    const position = positions.get(d.id);
    return position === undefined ? base : { ...base, position };
  });
}
