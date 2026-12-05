import { moneyShort, money } from "../lib/format";
import { OPEN_STAGES } from "../lib/stages";
import type { Stage } from "../api/types";

/** One bar split by open stage, each segment as wide as its value (D7, D8). */
export function StageRibbon({
  values,
  height = 36,
}: {
  values: Partial<Record<Stage, number>>;
  height?: number;
}) {
  const segments = OPEN_STAGES.map((s) => ({ stage: s, value: values[s.key] ?? 0 })).filter(
    (x) => x.value > 0,
  );
  if (segments.length === 0) {
    return (
      <div className="ribbon empty" style={{ height }}>
        No open deals yet
      </div>
    );
  }
  return (
    <div
      className="ribbon"
      style={{ height }}
      role="img"
      aria-label="Open pipeline by stage"
      data-testid="stage-ribbon"
    >
      {segments.map(({ stage, value }) => (
        <div
          key={stage.key}
          style={{ flexGrow: value, flexBasis: 0, background: stage.color, color: stage.onColor }}
          title={`${stage.label}: ${money(value)}`}
          data-stage={stage.key}
          data-value={value}
        >
          {stage.label} · {moneyShort(value)}
        </div>
      ))}
    </div>
  );
}
