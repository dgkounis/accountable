import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Me } from "../api/types";
import { signOut } from "../lib/auth";
import { THEME_KEY, currentTheme } from "../lib/theme";
import { fakeApi } from "../test/fakeApi";
import { resetTheme, stubDevice } from "../test/pageStart";
import { renderWithProviders } from "../test/render";
import { UserMenu } from "./UserMenu";

const ME: Me = { id: "user-priya", name: "Priya Shah", email: "priya@example.com" };

afterEach(() => {
  resetTheme();
  vi.unstubAllGlobals();
});

function show(me: Me = ME) {
  fakeApi({ "GET /me": { body: me } });
  return renderWithProviders(<UserMenu />);
}

const button = () => screen.findByRole("button", { name: "Account menu for Priya Shah" });

async function open() {
  await userEvent.click(await button());
  return screen.getByRole("menu");
}

describe("the user menu (R28, D13)", () => {
  it("is a button with the user's initials, named for whose menu it is", async () => {
    show();
    const trigger = await button();
    expect(trigger).toHaveTextContent("PS");
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  });

  it("shows the name and email, the three themes, and Sign out", async () => {
    show();
    const menu = await open();
    expect(menu).toHaveTextContent("Priya Shah");
    expect(menu).toHaveTextContent("priya@example.com");
    expect(within(menu).getByText("Theme")).toBeInTheDocument();
    expect(
      within(menu)
        .getAllByRole("menuitemradio")
        .map((item) => item.textContent),
    ).toEqual(["Light", "Dark", "System"]);
    expect(within(menu).getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
  });

  it("checks the current theme, Light until one is chosen", async () => {
    show();
    const menu = await open();
    expect(within(menu).getByRole("menuitemradio", { name: "Light" })).toBeChecked();
    expect(within(menu).getByRole("menuitemradio", { name: "Dark" })).not.toBeChecked();
  });

  it("switches the theme and keeps the menu open, with the check moved", async () => {
    show();
    const menu = await open();
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Dark" }));
    expect(currentTheme()).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
  });

  it("System follows the device", async () => {
    stubDevice(true);
    show();
    const menu = await open();
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "System" }));
    expect(currentTheme()).toBe("dark");
    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeChecked();
  });

  it("signs out", async () => {
    show();
    const menu = await open();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("opens and moves through it with the keyboard", async () => {
    show();
    (await button()).focus();
    await userEvent.keyboard("{Enter}");
    // The first item, Light, takes the focus
    expect(
      within(screen.getByRole("menu")).getByRole("menuitemradio", { name: "Light" }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(currentTheme()).toBe("dark");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(await button()).toHaveFocus();
  });

  it("gives one letter for a person known only by their email", async () => {
    show({ id: "user-x", name: "sam@example.com", email: "sam@example.com" });
    expect(
      await screen.findByRole("button", { name: "Account menu for sam@example.com" }),
    ).toHaveTextContent(/^S$/);
  });
});
