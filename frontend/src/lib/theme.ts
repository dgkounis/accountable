/**
 * Light, Dark or System (R24). The mode on screen is `data-theme="dark"` on <html>, or no
 * attribute for light. The choice is kept in localStorage (decision 11); the inline script in
 * index.html applies it before the page draws, so that script must use the same key and rule.
 */
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

export const THEME_KEY = "accountable-theme";
const DEVICE_DARK = "(prefers-color-scheme: dark)";
const CHOICES: readonly string[] = ["light", "dark", "system"];

const listeners = new Set<() => void>();
/** The choice made on this visit, for when storage is blocked. */
let unsaved: ThemeChoice = "light";

function isChoice(value: string | null): value is ThemeChoice {
  return value !== null && CHOICES.includes(value);
}

/** The saved choice; light until one is made. */
export function themeChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return isChoice(saved) ? saved : "light";
  } catch {
    return unsaved;
  }
}

function deviceQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(DEVICE_DARK) : null;
}

/** The mode the page is showing. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply() {
  const choice = themeChoice();
  const dark = choice === "dark" || (choice === "system" && deviceQuery()?.matches === true);
  if (dark) document.documentElement.dataset.theme = "dark";
  else document.documentElement.removeAttribute("data-theme");
  listeners.forEach((listener) => listener());
}

export function setThemeChoice(choice: ThemeChoice) {
  unsaved = choice;
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage is blocked: the mode still changes for this visit
  }
  apply();
}

/** Follows the device's setting while anything is listening, when the choice is System. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  const device = deviceQuery();
  const onDeviceChange = () => {
    if (themeChoice() === "system") apply();
  };
  device?.addEventListener("change", onDeviceChange);
  return () => {
    listeners.delete(listener);
    device?.removeEventListener("change", onDeviceChange);
  };
}

/** The mode on screen (light or dark), re-rendering whenever it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}

/** The choice (Light, Dark or System), re-rendering whenever it changes. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, themeChoice);
}
