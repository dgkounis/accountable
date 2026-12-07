import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { TimelineEntry } from "../api/types";
import { renderWithProviders } from "../test/render";
import { Timeline } from "./Timeline";
import { PRIYA, SAM } from "../test/factories";

const now = new Date(2026, 11, 3, 15, 0);
const at = (day: number, hour: number) =>
  new Date(2026, 11 - (day > 3 ? 1 : 0), day, hour, 0).toISOString();

const entries: TimelineEntry[] = [
  {
    kind: "activity",
    by: PRIYA,
    id: 1,
    at: at(28, 10),
    description: "Oldest note",
    type: "note",
    contact: { id: 5, name: "Priya Shah" },
  },
  {
    kind: "activity",
    by: PRIYA,
    id: 2,
    at: at(3, 9),
    description: "Call about pricing",
    type: "call",
    follow_up_date: "2026-12-01",
    done: false,
    deal: { id: 9, name: "Fleet tracking rollout" },
  },
  {
    kind: "stage_change",
    by: PRIYA,
    id: 3,
    at: at(2, 16),
    description: "Moved from Proposal to Negotiation",
    from_stage: "proposal",
    to_stage: "negotiation",
    deal: { id: 9, name: "Fleet tracking rollout" },
  },
  {
    kind: "activity",
    by: PRIYA,
    id: 4,
    at: at(3, 11),
    description: "Sent the contract",
    type: "email",
    contact: { id: 5, name: "Priya Shah" },
  },
];

function setup(
  viewing: { kind: "contact" | "deal" | "organization"; id: number } = { kind: "contact", id: 5 },
) {
  return renderWithProviders(
    <Timeline entries={entries} viewing={viewing} today="2026-12-03" now={now} />,
  );
}

const texts = () =>
  screen
    .getAllByTestId("timeline-entry")
    .map((e) => within(e).getByText(/./, { selector: ".entry-text" }).textContent);

describe("Timeline (R12, R17)", () => {
  it("shows the time and who added each entry or made the move (R26)", () => {
    renderWithProviders(
      <Timeline
        entries={[{ ...entries[3], by: SAM }, entries[2]]}
        viewing={{ kind: "contact", id: 5 }}
        today="2026-12-03"
        now={now}
      />,
    );
    const [contract, moved] = screen.getAllByTestId("timeline-entry");
    expect(within(contract).getByText(/· Sam Lee/)).toHaveTextContent("11:00 · Sam Lee");
    expect(within(moved).getByText(/· Priya Shah/)).toHaveTextContent("16:00 · Priya Shah");
  });

  it("shows entries newest first under date headings", () => {
    setup();
    expect(texts()).toEqual([
      "Sent the contract",
      "Call about pricing",
      "Moved from Proposal to Negotiation",
      "Oldest note",
    ]);
    expect(
      screen.getAllByText(/^(Today|Yesterday|28 November)$/).map((h) => h.textContent),
    ).toEqual(["Today", "Yesterday", "28 November"]);
  });

  it("names the record an entry belongs to when it's another record", () => {
    setup({ kind: "contact", id: 5 });
    const [contract, call] = screen.getAllByTestId("timeline-entry");
    expect(within(contract).queryByRole("link")).toBeNull();
    expect(within(call).getByRole("link", { name: "Fleet tracking rollout" })).toHaveAttribute(
      "href",
      "/deals/9",
    );
  });

  it("names the contact when viewed from an organization", () => {
    setup({ kind: "organization", id: 1 });
    const [contract] = screen.getAllByTestId("timeline-entry");
    expect(within(contract).getByRole("link", { name: "Priya Shah" })).toHaveAttribute(
      "href",
      "/contacts/5",
    );
  });

  it("has a Done checkbox and a due label only on follow-ups", () => {
    setup();
    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(1);
    expect(checkboxes[0]).toHaveAccessibleName("Mark done: Call about pricing");
    expect(screen.getByText("2 days overdue")).toBeInTheDocument();
  });

  it("opens a smaller edit dialog for stage changes, with just the wording and time", async () => {
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Actions for Moved from Proposal to Negotiation" }),
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit stage change" });
    expect(dialog).toHaveClass("small");
    expect(within(dialog).getByLabelText("Wording")).toHaveValue(
      "Moved from Proposal to Negotiation",
    );
    expect(within(dialog).getByLabelText("Date and time")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Type")).toBeNull();
  });

  it("opens the full edit dialog for activities", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Sent the contract" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
    expect(dialog).not.toHaveClass("small");
    expect(within(dialog).getByLabelText("Type")).toHaveValue("email");
  });
});
