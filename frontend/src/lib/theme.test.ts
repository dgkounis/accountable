import { afterEach, describe, expect, it, vi } from "vitest";
import { resetTheme, runPageStartScript } from "../test/pageStart";
import { THEME_KEY, currentTheme, setTheme } from "./theme";

const html = document.documentElement;

function blockStorage() {
  const blocked = () => {
    throw new DOMException("Storage is blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
}

afterEach(() => {
  vi.restoreAllMocks();
  resetTheme();
});

describe("opening a page applies the saved mode (R24, decision 11)", () => {
  it("opens in light mode with nothing saved", () => {
    runPageStartScript();
    expect(currentTheme()).toBe("light");
    expect(html).not.toHaveAttribute("data-theme");
  });

  it("opens in dark mode when dark was saved", () => {
    localStorage.setItem(THEME_KEY, "dark");
    runPageStartScript();
    expect(currentTheme()).toBe("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  it("opens in light mode for anything else saved", () => {
    localStorage.setItem(THEME_KEY, "purple");
    runPageStartScript();
    expect(currentTheme()).toBe("light");
  });

  it("opens in light mode when storage is blocked", () => {
    blockStorage();
    expect(() => runPageStartScript()).not.toThrow();
    expect(currentTheme()).toBe("light");
  });
});

describe("choosing a mode", () => {
  it("switches to dark and saves it", () => {
    setTheme("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("switches back to light and saves it", () => {
    setTheme("dark");
    setTheme("light");
    expect(html).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("still switches for this visit when storage is blocked", () => {
    blockStorage();
    setTheme("dark");
    expect(currentTheme()).toBe("dark");
  });
});
