import { describe, expect, it } from "vitest";
import { stageInfo } from "../lib/stages";
import tokensCss from "./tokens.css?raw";

/** Every source file in frontend/src except the tokens themselves and the tests. */
const sources = import.meta.glob<string>(
  ["../**/*.{ts,tsx,css}", "!./tokens.css", "!../**/*.test.{ts,tsx}", "!../test/**"],
  { query: "?raw", import: "default", eager: true },
);

const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** The custom properties declared in the block that starts with `selector`. */
function block(selector: string): Record<string, string> {
  const css = withoutComments(tokensCss);
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return {};
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[name] = value.trim().replace(/\s+/g, " ");
  }
  return tokens;
}

const light = () => block(":root");
const dark = () => block(':root[data-theme="dark"]');

/** The light tokens as they were before dark mode (intent success criterion 3). */
const LIGHT_BEFORE_DARK_MODE: Record<string, string> = {
  "--page": "#f0f4f5",
  "--panel": "#ffffff",
  "--ink": "#073b4c",
  "--ink-muted": "rgba(7, 59, 76, 0.65)",
  "--ink-faint": "rgba(7, 59, 76, 0.1)",
  "--ink-line": "rgba(7, 59, 76, 0.08)",
  "--sea-green": "#06d6a0",
  "--sea-green-text": "#03805f",
  "--marigold": "#ffc145",
  "--marigold-text": "#8c5e00",
  "--coral": "#f78c6b",
  "--coral-text": "#b04a2a",
  "--cerulean": "#118ab2",
  "--cerulean-text": "#0e7698",
  "--raspberry": "#ef476f",
  "--raspberry-text": "#c42a50",
  "--sea-mist": "#cdd8db",
  "--lost": "rgba(7, 59, 76, 0.35)",
  "--stage-new": "var(--sea-mist)",
  "--stage-qualified": "var(--cerulean)",
  "--stage-proposal": "var(--marigold)",
  "--stage-negotiation": "var(--coral)",
  "--stage-won": "var(--sea-green)",
  "--stage-lost": "var(--lost)",
  "--radius-panel": "16px",
  "--radius-card": "12px",
  "--radius-control": "10px",
  "--gutter": "24px",
  "--page-pad": "clamp(16px, calc(4vw - 19px), 32px)",
  "--font-sans": '"Instrument Sans", system-ui, sans-serif',
  "--font-serif": '"Instrument Serif", Georgia, serif',
  "--font-mono": '"JetBrains Mono", ui-monospace, monospace',
};

type Rgba = [number, number, number, number];

/** A dark token's value as a color, following var() references back to the light block. */
function darkColor(name: string): Rgba {
  return colorIn("dark", name);
}

/** A token's value as a color in one mode; dark mode falls back to the light block. */
function colorIn(mode: "light" | "dark", name: string): Rgba {
  const value = (mode === "dark" ? dark()[name] : undefined) ?? light()[name];
  const reference = value.match(/^var\((--[\w-]+)\)$/);
  if (reference) return colorIn(mode, reference[1]);
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = value.match(/^rgba?\(([^)]+)\)$/);
  if (!rgba) throw new Error(`${name} is not a color: ${value}`);
  const [r, g, b, a = 1] = rgba[1].split(",").map(Number);
  return [r, g, b, a];
}

const blend = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
  1,
];

/** WCAG relative luminance and contrast ratio. */
function luminance([r, g, b]: Rgba): number {
  const linear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(text: Rgba, background: Rgba): number {
  const [lighter, darker] = [luminance(blend(text, background)), luminance(background)].sort(
    (x, y) => y - x,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

const DARK_TEXT = [
  "--ink",
  "--ink-muted",
  "--sea-green-text",
  "--marigold-text",
  "--coral-text",
  "--cerulean-text",
  "--raspberry-text",
  "--lost-text",
];

/** A color value: hex (also URL-encoded), rgb() or rgba(), or white or black used as a value. */
const COLOR = /(?:#|%23)[0-9a-f]{3,8}\b|\brgba?\(|(?<![\w-])(?:white|black)(?![\w-])/gi;

describe("color tokens (D4)", () => {
  it("keeps every light token at its value from before dark mode", () => {
    const tokens = light();
    for (const [name, value] of Object.entries(LIGHT_BEFORE_DARK_MODE)) {
      expect(tokens[name], name).toBe(value);
    }
  });

  it.each(["--panel", "--page"])("gives dark text at least 4.5:1 contrast on the dark %s", (bg) => {
    const background = darkColor(bg);
    const ratios = DARK_TEXT.map((name) => [name, contrast(darkColor(name), background)] as const);
    expect(dark()[bg], `dark mode defines ${bg}`).toBeDefined();
    for (const [name, ratio] of ratios) expect(ratio, name).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["light", "dark"] as const)(
    "gives text on the Lost fill at least 4.5:1 contrast in %s mode",
    (mode) => {
      const token = (value: string) => value.match(/^var\((--[\w-]+)\)$/)?.[1] ?? value;
      const lost = stageInfo("lost");
      for (const surface of ["--panel", "--page"]) {
        const fill = blend(colorIn(mode, token(lost.color)), colorIn(mode, surface));
        expect(contrast(colorIn(mode, token(lost.onColor)), fill), surface).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    },
  );

  it("defines no dark token that light mode lacks", () => {
    const names = Object.keys(dark());
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => !(name in light()))).toEqual([]);
  });

  it("writes colors only in tokens.css", () => {
    const found = Object.entries(sources).flatMap(([file, text]) =>
      withoutComments(text)
        .split("\n")
        .filter((line) => line.match(COLOR))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    expect(found).toEqual([]);
  });
});
