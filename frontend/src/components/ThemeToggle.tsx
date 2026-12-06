import { Moon, Sun } from "lucide-react";
import { setTheme, useTheme } from "../lib/theme";

/** The "Dark mode" button in the top bar (R24, D5): a moon in light mode, a sun in dark mode. */
export function ThemeToggle() {
  const dark = useTheme() === "dark";
  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label="Dark mode"
      aria-pressed={dark}
      title="Dark mode"
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
