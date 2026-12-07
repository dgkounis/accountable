import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { signIn } from "../test/fakeAuth";
import { SignIn } from "./SignIn";

async function fillIn(email = "priya@example.com", password = "secret-words") {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
}

describe("the sign-in screen (R27, D13)", () => {
  it("has a title, labelled fields and the line for people who aren't added yet", () => {
    render(<SignIn />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(
      screen.getByText("New here? Ask whoever runs Accountable to add you."),
    ).toBeInTheDocument();
  });

  it("signs in with Enter, sending the email and password", async () => {
    render(<SignIn />);
    await fillIn(" priya@example.com ");
    await userEvent.keyboard("{Enter}");
    expect(signIn).toHaveBeenCalledWith("priya@example.com", "secret-words");
  });

  it("says Signing in, with the button disabled, while it checks", async () => {
    let finish: (problem: string | null) => void = () => {};
    signIn.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    render(<SignIn />);
    await fillIn();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("button", { name: "Signing in" })).toBeDisabled();
    finish("Email or password is wrong.");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it.each([
    "Email or password is wrong.",
    "Couldn't reach the sign-in service. Check your connection and try again.",
  ])("shows %s below the fields", async (message) => {
    signIn.mockResolvedValue(message);
    render(<SignIn />);
    await fillIn();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });
});
