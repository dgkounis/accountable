/** Stage order, labels, colors and usual probabilities (R6, spec concern 2, D4). */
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
  /** Text color on white, for chips. */
  text: string;
}

export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    open: true,
    color: "#CDD8DB",
    onColor: "#073B4C",
    text: "#073B4C",
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 20,
    open: true,
    color: "#118AB2",
    onColor: "#FFFFFF",
    text: "#0E7698",
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 40,
    open: true,
    color: "#FFC145",
    onColor: "#073B4C",
    text: "#8C5E00",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 60,
    open: true,
    color: "#F78C6B",
    onColor: "#073B4C",
    text: "#B04A2A",
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    open: false,
    color: "#06D6A0",
    onColor: "#073B4C",
    text: "#03805F",
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    open: false,
    color: "#A8BAC0",
    onColor: "#073B4C",
    text: "#4B6E7A",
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
  { key: "lead", label: "Lead", plural: "Leads", color: "#FFC145", text: "#8C5E00" },
  { key: "qualified", label: "Qualified", plural: "Qualified", color: "#118AB2", text: "#0E7698" },
  { key: "customer", label: "Customer", plural: "Customers", color: "#06D6A0", text: "#03805F" },
];

export function statusInfo(status: Status) {
  return STATUSES.find((s) => s.key === status)!;
}

export const ACTIVITY_TYPES: { key: ActivityType; label: string }[] = [
  { key: "note", label: "Note" },
  { key: "call", label: "Call" },
  { key: "email", label: "Email" },
];

export const INK = "#073B4C";
export const SEA_GREEN = "#06D6A0";
