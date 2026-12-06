/** Stage order, labels, colors and usual probabilities (R6, spec concern 2, D4). Colors are tokens. */
import type { ActivityType, Stage, Status } from "../api/types";

export interface StageInfo {
  key: Stage;
  label: string;
  probability: number;
  open: boolean;
  /** Fill color, for bars, dots and charts. */
  color: string;
  /** Text color on top of the fill. */
  onColor: string;
  /** Text color on the panel, for chips. */
  text: string;
}

export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    open: true,
    color: "var(--stage-new)",
    onColor: "var(--on-bright)",
    text: "var(--ink)",
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 20,
    open: true,
    color: "var(--stage-qualified)",
    onColor: "var(--on-strong)",
    text: "var(--cerulean-text)",
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 40,
    open: true,
    color: "var(--stage-proposal)",
    onColor: "var(--on-bright)",
    text: "var(--marigold-text)",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 60,
    open: true,
    color: "var(--stage-negotiation)",
    onColor: "var(--on-bright)",
    text: "var(--coral-text)",
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    open: false,
    color: "var(--stage-won)",
    onColor: "var(--on-bright)",
    text: "var(--sea-green-text)",
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    open: false,
    color: "var(--stage-lost)",
    onColor: "var(--on-bright)",
    text: "var(--lost-text)",
  },
];

export const OPEN_STAGES = STAGES.filter((s) => s.open);
export const FUNNEL_STAGES = STAGES.filter((s) => s.key !== "lost");

const byKey = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<Stage, StageInfo>;

export function stageInfo(stage: Stage): StageInfo {
  return byKey[stage];
}

export function isOpen(stage: Stage): boolean {
  return byKey[stage].open;
}

export function usualProbability(stage: Stage): number {
  return byKey[stage].probability;
}

export const STATUSES: {
  key: Status;
  label: string;
  plural: string;
  color: string;
  text: string;
}[] = [
  {
    key: "lead",
    label: "Lead",
    plural: "Leads",
    color: "var(--status-lead)",
    text: "var(--marigold-text)",
  },
  {
    key: "qualified",
    label: "Qualified",
    plural: "Qualified",
    color: "var(--status-qualified)",
    text: "var(--cerulean-text)",
  },
  {
    key: "customer",
    label: "Customer",
    plural: "Customers",
    color: "var(--status-customer)",
    text: "var(--sea-green-text)",
  },
];

export function statusInfo(status: Status) {
  return STATUSES.find((s) => s.key === status)!;
}

export const ACTIVITY_TYPES: { key: ActivityType; label: string }[] = [
  { key: "note", label: "Note" },
  { key: "call", label: "Call" },
  { key: "email", label: "Email" },
];
