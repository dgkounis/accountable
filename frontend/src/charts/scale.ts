/**
 * A round top for a chart's value axis, a little above `value`, so it splits into four even,
 * readable steps (as in design option B): 202,000 becomes 240,000 ($60k steps).
 */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const padded = value * 1.08;
  const power = 10 ** Math.floor(Math.log10(padded));
  const step =
    [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((s) => padded / power <= s + 1e-9) ?? 10;
  return step * power;
}

/** Five ticks from 0 to `max`, in quarters. */
export function quarterTicks(max: number): number[] {
  return [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
}
