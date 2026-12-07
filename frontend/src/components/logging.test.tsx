import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimelineEntry } from "../api/types";
import { toLocalInput } from "../lib/format";
import { fakeApi, invalid } from "../test/fakeApi";
import { renderWithProviders } from "../test/render";
import { ActivityComposer } from "./ActivityComposer";
import { Timeline } from "./Timeline";
import { PRIYA } from "../test/factories";

/** Type into a field in one go, which keeps the tests quick. */
async function fill(label: string, text: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the Log activity box (R17, D9)", () => {
  it("logs an activity on a deal, then clears the box but keeps the type", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({ "POST /activities": { body: {} } });
    renderWithProviders(<ActivityComposer target={{ deal_id: 4 }} />);
    const types = screen.getByRole("group", { name: "Activity type" });
    expect(within(types).getByRole("button", { name: "Note" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(types).getByRole("button", { name: "Email" }));
    expect(within(types).getByRole("button", { name: "Email" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fill("Description", "Sent the proposal");
    fireEvent.change(screen.getByLabelText("Follow up on"), { target: { value: "2026-12-12" } });
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await backend.sent("POST", "/activities")).toMatchObject({
      type: "email",
      description: "Sent the proposal",
      follow_up_date: "2026-12-12",
      deal_id: 4,
    });
    await vi.waitFor(() => expect(success).toHaveBeenCalledWith("Activity logged"));
    expect(screen.getByLabelText("Description")).toHaveValue("");
    expect(within(types).getByRole("button", { name: "Email" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("sends a time typed by hand", async () => {
    const backend = fakeApi({ "POST /activities": { body: {} } });
    renderWithProviders(<ActivityComposer target={{ contact_id: 7 }} />);
    fireEvent.change(screen.getByLabelText("Date and time"), {
      target: { value: "2026-12-01T09:30" },
    });
    await fill("Description", "Met for coffee");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    const body = (await backend.sent("POST", "/activities")) as { occurred_at: string };
    expect(toLocalInput(body.occurred_at)).toBe("2026-12-01T09:30");
  });

  it("asks for a description before logging", async () => {
    const backend = fakeApi();
    renderWithProviders(<ActivityComposer target={{ contact_id: 7 }} />);
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Enter a description")).toBeInTheDocument();
    expect(backend.calls).toEqual([]);
  });

  it("shows the backend's message under its field", async () => {
    fakeApi({ "POST /activities": invalid({ follow_up_date: "Pick a date after today" }) });
    renderWithProviders(<ActivityComposer target={{ contact_id: 7 }} />);
    await fill("Description", "Call back");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Pick a date after today")).toBeInTheDocument();
  });

  it("keeps the time up with the clock until it's changed by hand (R4)", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date(2026, 11, 3, 9, 0));
    renderWithProviders(<ActivityComposer target={{ contact_id: 7 }} />);
    const when = screen.getByLabelText("Date and time");
    expect(when).toHaveValue("2026-12-03T09:00");
    vi.setSystemTime(new Date(2026, 11, 3, 9, 5));
    act(() => vi.advanceTimersByTime(30_000));
    expect(when).toHaveValue("2026-12-03T09:05");
    fireEvent.change(when, { target: { value: "2026-12-02T17:00" } });
    vi.setSystemTime(new Date(2026, 11, 3, 9, 10));
    act(() => vi.advanceTimersByTime(30_000));
    expect(when).toHaveValue("2026-12-02T17:00");
  });
});

const followUp: TimelineEntry = {
  kind: "activity",
  by: PRIYA,
  id: 2,
  at: new Date(2026, 11, 3, 9, 0).toISOString(),
  description: "Call about pricing",
  type: "call",
  follow_up_date: "2026-12-01",
  done: true,
};

describe("the timeline (R12, R17)", () => {
  it("invites logging on a contact or deal with nothing yet", () => {
    renderWithProviders(
      <Timeline entries={[]} viewing={{ kind: "deal", id: 1 }} today="2026-12-03" />,
    );
    expect(
      screen.getByText("Nothing logged yet. Log a note, call or email above."),
    ).toBeInTheDocument();
  });

  it("points an empty organization to its contacts and deals", () => {
    renderWithProviders(
      <Timeline entries={[]} viewing={{ kind: "organization", id: 1 }} today="2026-12-03" />,
    );
    expect(
      screen.getByText(
        "No activity yet. Log activities on this organization's contacts and deals.",
      ),
    ).toBeInTheDocument();
  });

  it("doesn't mark a done follow-up overdue", () => {
    renderWithProviders(
      <Timeline entries={[followUp]} viewing={{ kind: "contact", id: 5 }} today="2026-12-03" />,
    );
    expect(
      screen.getByRole("checkbox", { name: "Mark not done: Call about pricing" }),
    ).toBeVisible();
    const due = screen.getByText("2 days overdue").closest(".due");
    expect(due).toHaveClass("done");
    expect(due).not.toHaveClass("overdue");
  });

  it("asks before deleting an entry", async () => {
    renderWithProviders(
      <Timeline entries={[followUp]} viewing={{ kind: "contact", id: 5 }} today="2026-12-03" />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Actions for Call about pricing" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete this activity?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("closes the edit dialog on Cancel", async () => {
    renderWithProviders(
      <Timeline entries={[followUp]} viewing={{ kind: "contact", id: 5 }} today="2026-12-03" />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Actions for Call about pricing" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
