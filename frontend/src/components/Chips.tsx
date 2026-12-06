import type { Stage, Status } from "../api/types";
import { stageInfo, statusInfo } from "../lib/stages";

/** A stage as a soft chip: the color at 18% behind its text version (D4). */
export function StageChip({ stage }: { stage: Stage }) {
  const s = stageInfo(stage);
  return (
    <span
      className="chip"
      style={{ background: `color-mix(in srgb, ${s.color} 22%, var(--panel))`, color: s.text }}
    >
      {s.label}
    </span>
  );
}

export function StatusChip({ status }: { status: Status }) {
  const s = statusInfo(status);
  return (
    <span
      className="chip"
      style={{ background: `color-mix(in srgb, ${s.color} 18%, var(--panel))`, color: s.text }}
    >
      {s.label}
    </span>
  );
}

export function LateTag() {
  return <span className="tag-late">Late</span>;
}

export function StageDot({ stage }: { stage: Stage }) {
  return <i className="dot" style={{ background: stageInfo(stage).color }} aria-hidden="true" />;
}
