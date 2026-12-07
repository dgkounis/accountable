import { vi } from "vitest";
import indexHtml from "../../index.html?raw";

/** Run the inline script that index.html runs before the page draws: it applies the saved mode. */
export function runPageStartScript() {
  const script = indexHtml.match(/<script>([\s\S]*?)<\/script>/);
  if (!script) throw new Error("index.html has no inline script");
  new Function(script[1])();
}

/**
 * A stand-in for the device's light or dark setting: jsdom has no `matchMedia`. `setDark`
 * changes it while the page is open, telling every listener, as a browser does.
 */
export function stubDevice(dark: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const query = {
    get matches() {
      return dark;
    },
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    setDark(value: boolean) {
      dark = value;
      listeners.forEach((listener) => listener({ matches: value } as MediaQueryListEvent));
    },
    listening: () => listeners.size,
  };
}

/** Back to a fresh browser: nothing saved, light mode, no device setting. */
export function resetTheme() {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  vi.unstubAllGlobals();
}
