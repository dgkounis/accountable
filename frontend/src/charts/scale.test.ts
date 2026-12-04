import { describe, expect, it } from "vitest";
import { niceMax, quarterTicks } from "./scale";

describe("niceMax", () => {
  it("rounds up to a top that splits into four even steps", () => {
    expect(niceMax(140_000)).toBe(160_000);
    expect(niceMax(202_000)).toBe(240_000);
    expect(niceMax(95_000)).toBe(120_000);
    expect(niceMax(1_000)).toBe(1_200);
  });

  it("gives an axis even with no values", () => {
    expect(niceMax(0)).toBe(1);
  });
});

describe("quarterTicks", () => {
  it("splits the axis in quarters", () => {
    expect(quarterTicks(160_000)).toEqual([0, 40_000, 80_000, 120_000, 160_000]);
  });
});
