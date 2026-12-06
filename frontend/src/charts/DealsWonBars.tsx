import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "../api/types";
import { money, plural } from "../lib/format";
import { AXIS, GRID, Measured, TipCard } from "./Measured";
import { monthInitial, monthLong } from "./months";

// The same height as the funnel beside it, so the bottom row has no empty space (D7)
const HEIGHT = 300;

type Month = Dashboard["months"][number];

/** Deals won per month, Sea Green bars (D7). */
export function DealsWonBars({ months }: { months: Month[] }) {
  // One step above the best month, a tick for every deal while that stays readable
  const top = Math.max(0, ...months.map((m) => m.deals_won)) + 1;
  const ticks = top <= 6 ? Array.from({ length: top + 1 }, (_, i) => i) : undefined;
  return (
    <Measured height={HEIGHT} label="Deals won by month">
      {(width) => (
        <BarChart
          width={width}
          height={HEIGHT}
          data={months}
          margin={{ top: 8, right: 4, bottom: 0, left: -20 }}
          barCategoryGap={4}
        >
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="month"
            tickFormatter={monthInitial}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <YAxis
            domain={[0, top]}
            ticks={ticks}
            allowDecimals={false}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            cursor={{ fill: "color-mix(in srgb, var(--ink) 4%, transparent)" }}
            content={({ active, payload }) => {
              const row = active && payload?.[0] ? (payload[0].payload as Month) : null;
              return row ? (
                <TipCard
                  title={monthLong(row.month)}
                  lines={[plural(row.deals_won, "deal") + " won", money(row.revenue_won)]}
                />
              ) : null;
            }}
          />
          <Bar
            dataKey="deals_won"
            fill="var(--sea-green)"
            radius={[4, 4, 0, 0]}
            maxBarSize={18}
            isAnimationActive={false}
          />
        </BarChart>
      )}
    </Measured>
  );
}
