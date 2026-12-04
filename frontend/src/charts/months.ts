import { format, parseISO } from "date-fns";

export const monthName = (iso: string) => format(parseISO(iso), "MMM");
export const monthLong = (iso: string) => format(parseISO(iso), "MMMM yyyy");
export const monthInitial = (iso: string) => format(parseISO(iso), "MMMMM");

/** "2026", or "Feb 2026 to Jan 2027" when the 12 months cross a year. */
export function monthRange(months: { month: string }[]): string {
  if (months.length === 0) return "";
  const first = parseISO(months[0].month);
  const last = parseISO(months[months.length - 1].month);
  if (first.getFullYear() === last.getFullYear()) return format(first, "yyyy");
  return `${format(first, "MMM yyyy")} to ${format(last, "MMM yyyy")}`;
}
