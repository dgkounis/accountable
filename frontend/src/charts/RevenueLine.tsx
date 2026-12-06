import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "../api/types";
import { money, moneyShort, plural } from "../lib/format";
import { AXIS, GRID, Measured, TipCard } from "./Measured";
import { monthLong, monthName } from "./months";
import { niceMax, quarterTicks } from "./scale";

type Month = Dashboard["months"][number];

/** Revenue won per month for 12 months, in Sea Green with a faint fill (D7). */
export function RevenueLine({ months }: { months: Month[] }) {
  const top = niceMax(Math.max(1_000, ...months.map((m) => m.revenue_won)));
  return (
    <Measured height={240} label="Revenue won by month">
      {(width) => (
        <AreaChart
          width={width}
          height={240}
          data={months}
          margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--sea-green)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--sea-green)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="month"
            tickFormatter={monthName}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <YAxis
            domain={[0, top]}
            ticks={quarterTicks(top)}
            tickFormatter={moneyShort}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip
            cursor={{ stroke: GRID, strokeWidth: 1 }}
            content={({ active, payload }) => {
              const row = active && payload?.[0] ? (payload[0].payload as Month) : null;
              return row ? (
                <TipCard
                  title={monthLong(row.month)}
                  lines={[money(row.revenue_won), plural(row.deals_won, "deal") + " won"]}
                />
              ) : null;
            }}
          />
          <Area
            type="linear"
            dataKey="revenue_won"
            stroke="var(--sea-green)"
            strokeWidth={2.5}
            fill="url(#revenue-fill)"
            dot={{ r: 4, fill: "var(--sea-green)", stroke: "var(--panel)", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "var(--sea-green)", stroke: "var(--panel)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </Measured>
  );
}
