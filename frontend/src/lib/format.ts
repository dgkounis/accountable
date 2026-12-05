/** Money, dates and relative times (D4). Plain dates are read with parseISO, never new Date(string). */
import {
  differenceInCalendarDays,
  differenceInMinutes,
  format,
  isSameDay,
  isSameYear,
  isYesterday,
  parseISO,
} from "date-fns";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** "$48,000" */
export function money(value: number): string {
  return usd.format(Math.round(value));
}

/** "$48k", "$1.2M": for chart axes, cards and labels. */
export function moneyShort(value: number): string {
  const n = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const trim = (s: string) => s.replace(/\.0$/, "");
  if (n >= 1_000_000) return `${sign}$${trim((n / 1_000_000).toFixed(1))}M`;
  if (n >= 10_000) return `${sign}$${Math.round(n / 1000)}k`;
  if (n >= 1_000) return `${sign}$${trim((n / 1000).toFixed(1))}k`;
  return `${sign}$${Math.round(n)}`;
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Today as "yyyy-MM-dd" in the browser's time zone. */
export function localToday(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

/** "22 Dec", or "26 Feb 2027" when the date isn't in the same year as today. */
export function shortDate(iso: string, today: string, alwaysYear = false): string {
  const date = parseISO(iso);
  return alwaysYear || !isSameYear(date, parseISO(today))
    ? format(date, "d MMM yyyy")
    : format(date, "d MMM");
}

/** "22 Dec 2026" */
export function fullDate(iso: string): string {
  return format(parseISO(iso), "d MMM yyyy");
}

/** "Thursday 3 December" */
export function longToday(today: string): string {
  return format(parseISO(today), "EEEE d MMMM");
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", "28 Nov" */
export function timeAgo(isoDateTime: string, now: Date = new Date()): string {
  const at = parseISO(isoDateTime);
  const minutes = differenceInMinutes(now, at);
  if (minutes < 1) return "Just now";
  if (isSameDay(at, now))
    return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
  if (isYesterday(at) || differenceInCalendarDays(now, at) === 1) return "Yesterday";
  const days = differenceInCalendarDays(now, at);
  if (days > 1 && days < 7) return `${days} days ago`;
  return isSameYear(at, now) ? format(at, "d MMM") : format(at, "d MMM yyyy");
}

/** "9 days overdue", "1 day overdue", "Due today", "Due tomorrow", "Due Mon 7 Dec" */
export function dueLabel(followUpDate: string, today: string): string {
  const due = parseISO(followUpDate);
  const days = differenceInCalendarDays(due, parseISO(today));
  if (days < -1) return `${-days} days overdue`;
  if (days === -1) return "1 day overdue";
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return isSameYear(due, parseISO(today))
    ? `Due ${format(due, "EEE d MMM")}`
    : `Due ${format(due, "EEE d MMM yyyy")}`;
}

export function isOverdue(followUpDate: string, today: string): boolean {
  return followUpDate < today;
}

/** Timeline day headings: "Today", "Yesterday", "28 November", "28 November 2025" */
export function dayHeading(isoDateTime: string, now: Date = new Date()): string {
  const at = parseISO(isoDateTime);
  if (isSameDay(at, now)) return "Today";
  if (differenceInCalendarDays(now, at) === 1) return "Yesterday";
  return isSameYear(at, now) ? format(at, "d MMMM") : format(at, "d MMMM yyyy");
}

/** A time in local time, for timelines: "14:30" */
export function clockTime(isoDateTime: string): string {
  return format(parseISO(isoDateTime), "HH:mm");
}

/** A date-time for an <input type="datetime-local">, in local time. */
export function toLocalInput(isoDateTime: string | Date): string {
  const at = typeof isoDateTime === "string" ? parseISO(isoDateTime) : isoDateTime;
  return format(at, "yyyy-MM-dd'T'HH:mm");
}

/** A local date-time typed into a form, as ISO 8601 in UTC (D2). */
export function fromLocalInput(value: string): string {
  return parseISO(value).toISOString();
}

/** "1 deal", "3 deals" */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

const WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/** A count in words for the dashboard's summary line: "Twenty", "Forty-two". Digits from 100. */
export function countInWords(n: number): string {
  if (n < 20) return WORDS[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${WORDS[n % 10].toLowerCase()}` : "");
  return n.toLocaleString("en-US");
}
