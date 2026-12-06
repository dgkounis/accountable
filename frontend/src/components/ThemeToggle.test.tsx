import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { THEME_KEY } from "../lib/theme";
import { resetTheme, runPageStartScript } from "../test/pageStart";
import { ThemeToggle } from "./ThemeToggle";

const html = document.documentElement;
const toggle = () => screen.getByRole("button", { name: "Dark mode" });

afterEach(() => resetTheme());

describe("the dark mode toggle (R24)", () => {
  it("is off in light mode", () => {
    render(<ThemeToggle />);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("switches to dark mode and remembers it", async () => {
    render(<ThemeToggle />);
    await userEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("switches back to light mode", async () => {
    render(<ThemeToggle />);
    await userEvent.click(toggle());
    await userEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(html).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("starts on when dark mode was saved", () => {
    localStorage.setItem(THEME_KEY, "dark");
    runPageStartScript();
    render(<ThemeToggle />);
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
  });
});
