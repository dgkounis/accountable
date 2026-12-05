import { ArrowRight, Mail, Phone, StickyNote } from "lucide-react";
import type { ActivityType } from "../api/types";

/** Note, call and email are told apart by icon, not color; stage changes use an arrow (D4). */
export function ActivityIcon({
  type,
  size = 15,
}: {
  type: ActivityType | "stage_change";
  size?: number;
}) {
  const props = { size, "aria-hidden": true as const };
  if (type === "call") return <Phone {...props} />;
  if (type === "email") return <Mail {...props} />;
  if (type === "note") return <StickyNote {...props} />;
  return <ArrowRight {...props} />;
}
