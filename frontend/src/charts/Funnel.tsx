import { useState } from "react";
import type { Dashboard } from "../api/types";
import { money, moneyShort, plural } from "../lib/format";
import { stageInfo } from "../lib/stages";
import { Measured, TipCard } from "./Measured";

type Step = Dashboard["funnel"][number];

// Tall enough to fill the bottom row beside the 6 recent activity entries (D7)
const HEIGHT = 300;
const TOP = 34; // room for the value above each bar
const BOTTOM = 40; // room for the name and count below
const PLOT = HEIGHT - TOP - BOTTOM;

/** A bar with 4 px rounded top corners, anchored to the baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h / 2, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Share of value carried on to the next stage, as a whole percentage. */
export function carriedOn(from: Step, to: Step): number | null {
  return from.value > 0 ? Math.round((to.value / from.value) * 100) : null;
}

/**
 * The sales funnel (D7, concern 3): a bar per stage from New to Won in its stage color, its
 * short value above and its name and deal count below, joined by faint shapes labeled with
 * the share of value carried on. Every bar is labeled, so color is never the only cue.
 */
export function Funnel({ steps }: { steps: Step[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <Measured height={HEIGHT} label="Sales funnel">
      {(width) => {
        // Each stage gets an equal slot; its bar is half the slot, centered
        const slot = width / steps.length;
        const bar = slot * 0.5;
        const gap = slot - bar;
        const base = TOP + PLOT;
        const geo = steps.map((s, i) => {
          const h = s.value > 0 ? Math.max(3, (s.value / max) * PLOT) : 0;
          return { x: i * slot + gap / 2, y: base - h, h };
        });
        return (
          <div style={{ position: "relative" }}>
            <svg width={width} height={HEIGHT} data-testid="funnel">
              {steps.slice(1).map((step, i) => {
                const a = geo[i];
                const b = geo[i + 1];
                const share = carriedOn(steps[i], step);
                return (
                  <g key={`link-${step.stage}`}>
                    <path
                      d={`M${a.x + bar},${a.y}L${b.x},${b.y}L${b.x},${base}L${a.x + bar},${base}Z`}
                      fill="color-mix(in srgb, var(--ink) 5%, transparent)"
                    />
                    {share !== null && (
                      <text
                        x={a.x + bar + gap / 2}
                        y={base - 8}
                        textAnchor="middle"
                        className="funnel-share"
                      >
                        {share}%
                      </text>
                    )}
                  </g>
                );
              })}
              {steps.map((step, i) => {
                const g = geo[i];
                const info = stageInfo(step.stage);
                return (
                  <g
                    key={step.stage}
                    data-stage={step.stage}
                    data-value={step.value}
                    data-count={step.count}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  >
                    <rect
                      x={g.x - gap / 2}
                      y={0}
                      width={bar + gap}
                      height={HEIGHT}
                      fill="transparent"
                    />
                    {g.h > 0 && (
                      <path
                        d={barPath(g.x, g.y, bar, g.h)}
                        fill={info.color}
                        opacity={hover === null || hover === i ? 1 : 0.6}
                      />
                    )}
                    <text
                      x={g.x + bar / 2}
                      y={g.y - 8}
                      textAnchor="middle"
                      className="funnel-value"
                    >
                      {moneyShort(step.value)}
                    </text>
                    <text
                      x={g.x + bar / 2}
                      y={base + 17}
                      textAnchor="middle"
                      className="funnel-name"
                    >
                      {info.label}
                    </text>
                    <text
                      x={g.x + bar / 2}
                      y={base + 32}
                      textAnchor="middle"
                      className="funnel-count"
                    >
                      {plural(step.count, "deal")}
                    </text>
                  </g>
                );
              })}
            </svg>
            {hover !== null && (
              <div
                className="chart-tip-float"
                style={{
                  left: Math.min(width - 160, Math.max(0, geo[hover].x + bar / 2 - 80)),
                  top: Math.max(0, geo[hover].y - 76),
                }}
              >
                <TipCard
                  title={stageInfo(steps[hover].stage).label}
                  lines={[
                    `${plural(steps[hover].count, "deal")} reached this stage`,
                    money(steps[hover].value),
                  ]}
                />
              </div>
            )}
          </div>
        );
      }}
    </Measured>
  );
}
