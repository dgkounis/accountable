/**
 * Light or dark mode (R24). The mode is `data-theme="dark"` on <html>, or no attribute for light.
 * The choice is kept in localStorage (decision 11); the inline script in index.html applies it
 * before the page draws, so that script must use the same key.
 */
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

const listeners = new Set<() => void>();

/** The mode the page is showing. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else document.documentElement.removeAttribute("data-theme");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked: the mode still changes for this visit
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current mode, re-rendering whenever it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}
