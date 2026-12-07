import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetTheme, runPageStartScript, stubDevice } from "../test/pageStart";
import {
  THEME_KEY,
  currentTheme,
  setThemeChoice,
  themeChoice,
  useTheme,
  useThemeChoice,
} from "./theme";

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

describe("opening a page applies the saved choice (R24, decision 11)", () => {
  it("opens in light mode with nothing saved", () => {
    stubDevice(true);
    runPageStartScript();
    expect(currentTheme()).toBe("light");
    expect(html).not.toHaveAttribute("data-theme");
  });

  it("opens in dark mode when Dark was saved", () => {
    localStorage.setItem(THEME_KEY, "dark");
    runPageStartScript();
    expect(currentTheme()).toBe("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  it("opens in dark mode for System on a dark device, and light on a light one", () => {
    localStorage.setItem(THEME_KEY, "system");
    stubDevice(true);
    runPageStartScript();
    expect(currentTheme()).toBe("dark");

    html.removeAttribute("data-theme");
    stubDevice(false);
    runPageStartScript();
    expect(currentTheme()).toBe("light");
  });

  it("opens in light mode for System where the browser can't say", () => {
    localStorage.setItem(THEME_KEY, "system");
    vi.stubGlobal("matchMedia", undefined);
    runPageStartScript();
    expect(currentTheme()).toBe("light");
  });

  it("opens in light mode for anything else saved", () => {
    localStorage.setItem(THEME_KEY, "purple");
    runPageStartScript();
    expect(currentTheme()).toBe("light");
    expect(themeChoice()).toBe("light");
  });

  it("opens in light mode when storage is blocked", () => {
    blockStorage();
    expect(() => runPageStartScript()).not.toThrow();
    expect(currentTheme()).toBe("light");
  });
});

describe("choosing Light, Dark or System", () => {
  it("switches to Dark and saves it", () => {
    setThemeChoice("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(themeChoice()).toBe("dark");
  });

  it("switches back to Light and saves it", () => {
    setThemeChoice("dark");
    setThemeChoice("light");
    expect(html).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("System shows the device's mode, and saves System", () => {
    stubDevice(true);
    setThemeChoice("system");
    expect(currentTheme()).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("system");
  });

  it("System follows a change on the device while the page is open", () => {
    const device = stubDevice(false);
    setThemeChoice("system");
    const { result } = renderHook(() => useTheme());
    expect(result.current).toBe("light");

    act(() => device.setDark(true));
    expect(result.current).toBe("dark");
    expect(html).toHaveAttribute("data-theme", "dark");

    act(() => device.setDark(false));
    expect(result.current).toBe("light");
  });

  it("leaving System stops following the device", () => {
    const device = stubDevice(false);
    setThemeChoice("system");
    const { result } = renderHook(() => useTheme());
    act(() => setThemeChoice("light"));
    act(() => device.setDark(true));
    expect(result.current).toBe("light");
  });

  it("stops listening to the device once nothing on the page needs it", () => {
    const device = stubDevice(false);
    const { unmount } = renderHook(() => useTheme());
    expect(device.listening()).toBe(1);
    unmount();
    expect(device.listening()).toBe(0);
  });

  it("useThemeChoice follows the choice", () => {
    const { result } = renderHook(() => useThemeChoice());
    expect(result.current).toBe("light");
    act(() => setThemeChoice("system"));
    expect(result.current).toBe("system");
  });

  it("still switches for this visit when storage is blocked", () => {
    blockStorage();
    setThemeChoice("dark");
    expect(currentTheme()).toBe("dark");
    expect(themeChoice()).toBe("dark");
  });
});
