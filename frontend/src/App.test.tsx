import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App, { createQueryClient } from "./App";
import { fakeApi } from "./test/fakeApi";
import { org } from "./test/factories";
import { setSignedIn, setSignedOut } from "./test/fakeAuth";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState({}, "", "/");
});

describe("App (R13)", () => {
  it("shows the top bar on every page, and a friendly page for an unknown address", async () => {
    fakeApi();
    window.history.pushState({}, "", "/no-such-page");
    render(<App client={createQueryClient()} />);
    const sections = screen.getByRole("navigation", { name: "Sections" });
    expect(within(sections).getAllByRole("link")).toHaveLength(5);
    expect(screen.getByRole("heading", { name: "This page doesn't exist" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
    expect(window.location.pathname).toBe("/");
  });

  it("routes each section to its page", async () => {
    fakeApi();
    window.history.pushState({}, "", "/organizations");
    render(<App client={createQueryClient()} />);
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

describe("signing in and out (R27)", () => {
  it("shows the sign-in screen at the page's own address, with no top bar", () => {
    setSignedOut();
    const backend = fakeApi();
    window.history.pushState({}, "", "/deals/5");
    render(<App client={createQueryClient()} />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).toBeNull();
    expect(window.location.pathname).toBe("/deals/5");
    expect(backend.calls).toEqual([]);
  });

  it("opens the page that was asked for once signed in", async () => {
    setSignedOut();
    fakeApi();
    window.history.pushState({}, "", "/organizations");
    render(<App client={createQueryClient()} />);
    await userEvent.type(screen.getByLabelText("Email"), "priya@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret-words");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Organizations" }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/organizations");
  });

  it("brings the sign-in screen back at the same address when the backend refuses", async () => {
    fakeApi({ "GET /organizations": { status: 401, body: { detail: "Sign in to continue" } } });
    window.history.pushState({}, "", "/organizations");
    render(<App client={createQueryClient()} />);
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/organizations");
  });

  it("drops every record the page was holding when signing out", async () => {
    fakeApi({ "GET /organizations": { body: [org(1, "Acme Logistics")] } });
    window.history.pushState({}, "", "/organizations");
    render(<App client={createQueryClient()} />);
    expect(await screen.findByText("Acme Logistics")).toBeInTheDocument();

    act(() => setSignedOut());
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText("Acme Logistics")).toBeNull();

    fakeApi();
    act(() => setSignedIn());
    expect(
      await screen.findByRole("heading", { level: 1, name: "Organizations" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Acme Logistics")).toBeNull();
  });
});
