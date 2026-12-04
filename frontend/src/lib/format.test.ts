import { describe, expect, it } from "vitest";
import {
  countInWords,
  dayHeading,
  dueLabel,
  fromLocalInput,
  money,
  moneyShort,
  shortDate,
  timeAgo,
  toLocalInput,
} from "./format";

const TODAY = "2026-12-03"; // a Thursday

describe("money (D4)", () => {
  it("shows whole dollars with the currency", () => {
    expect(money(48000)).toBe("$48,000");
    expect(money(1147500)).toBe("$1,147,500");
    expect(money(0)).toBe("$0");
    expect(money(15850.4)).toBe("$15,850");
  });

  it("has a short form for charts and cards", () => {
    expect(moneyShort(48000)).toBe("$48k");
    expect(moneyShort(1_200_000)).toBe("$1.2M");
    expect(moneyShort(2_000_000)).toBe("$2M");
    expect(moneyShort(705_000)).toBe("$705k");
    expect(moneyShort(9_500)).toBe("$9.5k");
    expect(moneyShort(5_000)).toBe("$5k");
    expect(moneyShort(800)).toBe("$800");
    expect(moneyShort(0)).toBe("$0");
  });
});

describe("dates", () => {
  it("leaves out the year for this year and shows it for the next", () => {
    expect(shortDate("2026-12-22", TODAY)).toBe("22 Dec");
    expect(shortDate("2027-02-26", TODAY)).toBe("26 Feb 2027");
    expect(shortDate("2026-12-22", TODAY, true)).toBe("22 Dec 2026");
  });

  it("reads plain dates as local dates, not UTC midnight (risk 2)", () => {
    expect(shortDate("2026-01-01", "2026-06-01")).toBe("1 Jan");
  });

  it("round-trips local date-times through UTC", () => {
    const iso = fromLocalInput("2026-12-03T09:30");
    expect(iso.endsWith("Z")).toBe(true);
    expect(toLocalInput(iso)).toBe("2026-12-03T09:30");
  });
});

describe("time ago", () => {
  const now = new Date(2026, 11, 3, 15, 0);
  it("says how long ago", () => {
    expect(timeAgo(new Date(2026, 11, 3, 14, 59, 40).toISOString(), now)).toBe("Just now");
    expect(timeAgo(new Date(2026, 11, 3, 14, 45).toISOString(), now)).toBe("15 min ago");
    expect(timeAgo(new Date(2026, 11, 3, 12, 0).toISOString(), now)).toBe("3 h ago");
    expect(timeAgo(new Date(2026, 11, 2, 9, 0).toISOString(), now)).toBe("Yesterday");
    expect(timeAgo(new Date(2026, 10, 30, 9, 0).toISOString(), now)).toBe("3 days ago");
    expect(timeAgo(new Date(2026, 10, 20, 9, 0).toISOString(), now)).toBe("20 Nov");
  });

  it("heads timeline days", () => {
    expect(dayHeading(new Date(2026, 11, 3, 8, 0).toISOString(), now)).toBe("Today");
    expect(dayHeading(new Date(2026, 11, 2, 23, 0).toISOString(), now)).toBe("Yesterday");
    expect(dayHeading(new Date(2026, 10, 28, 10, 0).toISOString(), now)).toBe("28 November");
    expect(dayHeading(new Date(2025, 10, 28, 10, 0).toISOString(), now)).toBe("28 November 2025");
  });
});

describe("due labels (R10)", () => {
  it("labels overdue and coming-up follow-ups", () => {
    expect(dueLabel("2026-11-24", TODAY)).toBe("9 days overdue");
    expect(dueLabel("2026-12-02", TODAY)).toBe("1 day overdue");
    expect(dueLabel("2026-12-03", TODAY)).toBe("Due today");
    expect(dueLabel("2026-12-04", TODAY)).toBe("Due tomorrow");
    expect(dueLabel("2026-12-07", TODAY)).toBe("Due Mon 7 Dec");
    expect(dueLabel("2027-01-04", TODAY)).toBe("Due Mon 4 Jan 2027");
  });
});

describe("count in words", () => {
  it("spells out counts for the summary line", () => {
    expect(countInWords(0)).toBe("No");
    expect(countInWords(4)).toBe("Four");
    expect(countInWords(20)).toBe("Twenty");
    expect(countInWords(42)).toBe("Forty-two");
    expect(countInWords(140)).toBe("140");
  });
});
