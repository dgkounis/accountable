import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Draw a chart only once its box has a width, at a fixed height (risk 6): Recharts logs an
 * error when it draws into a box with no size.
 */
export function Measured({
  height,
  children,
  label,
}: {
  height: number;
  label: string;
  children: (width: number) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(Math.floor(node.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ height, width: "100%" }} role="img" aria-label={label}>
      {width > 0 && children(width)}
    </div>
  );
}

export const AXIS = {
  fontSize: 12,
  fill: "var(--ink-muted)",
  fontFamily: "Instrument Sans, sans-serif",
};
export const GRID = "var(--ink-line)";

/** A rounded tooltip card in the panel color (D7). */
export function TipCard({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="chart-tip">
      <div className="chart-tip-title">{title}</div>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}
