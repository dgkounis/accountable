import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App, { createQueryClient } from "./App";
import { fakeApi } from "./test/fakeApi";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState({}, "", "/");
});

describe("App (R13)", () => {
  it("shows the top bar on every page, and a friendly page for an unknown address", async () => {
    fakeApi();
    window.history.pushState({}, "", "/no-such-page");
    render(<App />);
    const sections = screen.getByRole("navigation", { name: "Sections" });
    expect(within(sections).getAllByRole("link")).toHaveLength(5);
    expect(screen.getByRole("heading", { name: "This page doesn't exist" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
    expect(window.location.pathname).toBe("/");
  });

  it("routes each section to its page", async () => {
    fakeApi();
    window.history.pushState({}, "", "/organizations");
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Organizations" })).toBeInTheDocument();
    const sections = screen.getByRole("navigation", { name: "Sections" });
    await userEvent.click(within(sections).getByRole("link", { name: "Pipeline" }));
    expect(screen.getByRole("heading", { level: 1, name: "Pipeline" })).toBeInTheDocument();
  });

  it("doesn't retry failed requests, so errors show at once", () => {
    const options = createQueryClient().getDefaultOptions();
    expect(options.queries?.retry).toBe(false);
    expect(options.mutations?.retry).toBe(false);
  });
});
