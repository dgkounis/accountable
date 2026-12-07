import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import type { TimelineEntry } from "../api/types";
import { StageChangeDialog } from "../components/StageChangeDialog";
import { fromLocalInput } from "../lib/format";
import { PRIYA, contact, deal, org } from "../test/factories";
import { fakeApi, invalid } from "../test/fakeApi";
import { renderWithProviders } from "../test/render";
import { ActivityForm } from "./ActivityForm";
import { ContactForm } from "./ContactForm";
import { DealForm } from "./DealForm";
import { OrganizationForm } from "./OrganizationForm";
import { showSaveError } from "./serverErrors";

/** Type into a field in one go, which keeps the tests quick. */
async function fill(label: string, text: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const organizations = { '["organizations"]': [org(1, "Acme Logistics"), org(2, "Bramble")] };

/** The lists every form loads, answered again after a save. */
const reloads = {
  "GET /organizations": { body: organizations['["organizations"]'] },
  "GET /contacts": { body: [] },
  "GET /meta": { body: { today: "2026-12-03", stages: [], statuses: [], activity_types: [] } },
};

describe("contact form (R2)", () => {
  it("adds a contact, starting at the organization it was opened from", async () => {
    const success = vi.spyOn(toast, "success");
    const saved = contact(9, "Priya Shah", 2);
    const backend = fakeApi({ ...reloads, "POST /contacts": { body: saved } });
    const onClose = vi.fn();
    const onSaved = vi.fn();
    renderWithProviders(
      <ContactForm open onClose={onClose} onSaved={onSaved} initialOrganizationId={2} />,
      { data: organizations },
    );
    expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("Organization")).toHaveValue("2");
    expect(screen.getByLabelText("Status")).toHaveValue("lead");
    await fill("Name", "Priya Shah");
    await fill("Email", "priya@example.com");
    await userEvent.selectOptions(screen.getByLabelText("Status"), "customer");
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await backend.sent("POST", "/contacts")).toMatchObject({
      name: "Priya Shah",
      email: "priya@example.com",
      organization_id: 2,
      status: "customer",
    });
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(onClose).toHaveBeenCalled();
    expect(success).toHaveBeenCalledWith("Contact saved");
  });

  it("edits a contact, filled in with what's saved", async () => {
    const priya = {
      ...contact(9, "Priya Shah", 1),
      email: "priya@example.com",
      phone: "555 0100",
      job_title: "Buyer",
      status: "customer" as const,
    };
    const backend = fakeApi({ "PATCH /contacts/9": { body: priya } });
    renderWithProviders(<ContactForm open onClose={() => {}} contact={priya} />, {
      data: organizations,
    });
    expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toHaveValue("555 0100");
    expect(screen.getByLabelText("Job title")).toHaveValue("Buyer");
    expect(screen.getByLabelText("Organization")).toHaveValue("1");
    await userEvent.selectOptions(screen.getByLabelText("Organization"), "");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await backend.sent("PATCH", "/contacts/9")).toMatchObject({ organization_id: null });
  });

  it("shows the backend's message under its field", async () => {
    fakeApi({ "POST /contacts": invalid({ email: "That email is already used" }) });
    renderWithProviders(<ContactForm open onClose={() => {}} />, { data: organizations });
    await fill("Name", "Priya");
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("That email is already used")).toBeInTheDocument();
  });

  it("asks for a name before saving", async () => {
    const backend = fakeApi();
    renderWithProviders(<ContactForm open onClose={() => {}} />, { data: organizations });
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(backend.calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  it("closes on Cancel", async () => {
    const onClose = vi.fn();
    renderWithProviders(<ContactForm open onClose={onClose} />, { data: organizations });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("organization form (R1)", () => {
  it("adds an organization", async () => {
    const saved = org(7, "Cobalt");
    const backend = fakeApi({ ...reloads, "POST /organizations": { body: saved } });
    const onSaved = vi.fn();
    renderWithProviders(<OrganizationForm open onClose={() => {}} onSaved={onSaved} />, {
      data: organizations,
    });
    await fill("Name", "Cobalt");
    await fill("Notes", "Met at the fair");
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await backend.sent("POST", "/organizations")).toMatchObject({
      name: "Cobalt",
      notes: "Met at the fair",
    });
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  });

  it("edits an organization, filled in with what's saved", async () => {
    const acme = { ...org(1, "Acme", "Logistics"), website: "https://acme.example" };
    const backend = fakeApi({ "PATCH /organizations/1": { body: acme } });
    renderWithProviders(<OrganizationForm open onClose={() => {}} organization={acme} />, {
      data: organizations,
    });
    expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Website")).toHaveValue("https://acme.example");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await backend.sent("PATCH", "/organizations/1")).toMatchObject({ name: "Acme" });
  });

  it("shows the backend's message under its field", async () => {
    fakeApi({ "POST /organizations": invalid({ website: "Enter a full web address" }) });
    renderWithProviders(<OrganizationForm open onClose={() => {}} />, { data: organizations });
    await fill("Name", "Cobalt");
    await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("Enter a full web address")).toBeInTheDocument();
  });
});

describe("deal form (R3, R7)", () => {
  const data = {
    ...organizations,
    '["contacts"]': [contact(10, "Zoe Adams", 1), contact(11, "Amara Nwosu", 2)],
    '["meta"]': { today: "2026-12-03", stages: [], statuses: [], activity_types: [] },
  };

  it("adds a deal, sending every field", async () => {
    const saved = deal(4);
    const backend = fakeApi({ ...reloads, "POST /deals": { body: saved } });
    const onSaved = vi.fn();
    renderWithProviders(<DealForm open onClose={() => {}} onSaved={onSaved} />, { data });
    await fill("Name", "Fleet tracking");
    await fill("Value (USD)", "25000");
    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await backend.sent("POST", "/deals")).toMatchObject({
      name: "Fleet tracking",
      value: 25000,
      stage: "new",
      probability: 10,
    });
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  });

  it("keeps a main contact already chosen", async () => {
    renderWithProviders(<DealForm open onClose={() => {}} initialContactId={10} />, { data });
    await userEvent.selectOptions(screen.getByLabelText("Organization"), "2");
    expect(screen.getByLabelText("Main contact")).toHaveValue("10");
  });

  it("starts at the organization it was opened from", () => {
    renderWithProviders(<DealForm open onClose={() => {}} initialOrganizationId={1} />, { data });
    expect(screen.getByLabelText("Organization")).toHaveValue("1");
  });

  it("sends a probability typed by hand on an edit", async () => {
    const backend = fakeApi({ "PATCH /deals/5": { body: deal(5) } });
    renderWithProviders(
      <DealForm open onClose={() => {}} deal={deal(5, { stage: "qualified", probability: 20 })} />,
      { data },
    );
    const probability = screen.getByLabelText("Probability of close (%)");
    await userEvent.clear(probability);
    await userEvent.type(probability, "35");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await backend.sent("PATCH", "/deals/5")).toMatchObject({ probability: 35 });
  });

  it("says why when saving fails for a reason that isn't a field", async () => {
    const error = vi.spyOn(toast, "error");
    fakeApi({ "POST /deals": { status: 500, body: { detail: "Database is busy" } } });
    renderWithProviders(<DealForm open onClose={() => {}} />, { data });
    await fill("Name", "Fleet");
    await fill("Value (USD)", "100");
    await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith("Database is busy"));
  });
});

const activity: TimelineEntry = {
  kind: "activity",
  by: PRIYA,
  id: 3,
  at: "2026-12-01T10:00:30.500Z",
  description: "Called about pricing",
  type: "call",
  follow_up_date: "2026-12-10",
  done: false,
};

describe("editing an activity (R17)", () => {
  it("sends a new time when it's changed", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({ "PATCH /activities/3": { body: {} } });
    const onClose = vi.fn();
    renderWithProviders(<ActivityForm entry={activity} onClose={onClose} />);
    expect(screen.getByLabelText("Follow up on")).toHaveValue("2026-12-10");
    fireEvent.change(screen.getByLabelText("Date and time"), {
      target: { value: "2026-11-30T08:15" },
    });
    await userEvent.selectOptions(screen.getByLabelText("Type"), "email");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await backend.sent("PATCH", "/activities/3")).toMatchObject({
      type: "email",
      occurred_at: fromLocalInput("2026-11-30T08:15"),
    });
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(success).toHaveBeenCalledWith("Activity saved");
  });

  it("starts a note when the entry has no type, and shows the backend's message", async () => {
    fakeApi({ "PATCH /activities/3": invalid({ follow_up_date: "Pick a later date" }) });
    renderWithProviders(
      <ActivityForm entry={{ ...activity, type: null, follow_up_date: null }} onClose={() => {}} />,
    );
    expect(screen.getByLabelText("Type")).toHaveValue("note");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Pick a later date")).toBeInTheDocument();
  });
});

describe("editing a stage change (concern 4)", () => {
  const change: TimelineEntry = {
    kind: "stage_change",
    by: PRIYA,
    id: 6,
    at: "2026-12-01T10:00:30.500Z",
    description: "Moved from Proposal to Negotiation",
  };

  it("keeps the exact time when only the wording changes", async () => {
    const backend = fakeApi({ "PATCH /stage-changes/6": { body: {} } });
    const onClose = vi.fn();
    renderWithProviders(<StageChangeDialog entry={change} onClose={onClose} />);
    await fill("Wording", " after the call");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await backend.sent("PATCH", "/stage-changes/6")).toEqual({
      description: "Moved from Proposal to Negotiation after the call",
    });
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("sends a new time when it's changed", async () => {
    const backend = fakeApi({ "PATCH /stage-changes/6": { body: {} } });
    renderWithProviders(<StageChangeDialog entry={change} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Date and time"), {
      target: { value: "2026-11-29T16:45" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await backend.sent("PATCH", "/stage-changes/6")).toMatchObject({
      changed_at: fromLocalInput("2026-11-29T16:45"),
    });
  });

  it("shows that it's saving, and closes on Cancel", async () => {
    fakeApi();
    const onClose = vi.fn();
    renderWithProviders(<StageChangeDialog entry={change} onClose={onClose} />);
    expect(screen.getByLabelText("Wording")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Saving..." })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("asks for wording and shows the backend's message", async () => {
    fakeApi({ "PATCH /stage-changes/6": invalid({ changed_at: "Can't be in the future" }) });
    renderWithProviders(<StageChangeDialog entry={change} onClose={() => {}} />);
    const wording = screen.getByLabelText("Wording");
    await userEvent.clear(wording);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter a description")).toBeInTheDocument();
    await userEvent.type(wording, "Moved");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Can't be in the future")).toBeInTheDocument();
  });
});

describe("save errors", () => {
  const setError = vi.fn() as unknown as UseFormSetError<{ name: string }>;

  it("shows a 422 for a field the form doesn't have as a toast", () => {
    const error = vi.spyOn(toast, "error");
    showSaveError(new ApiError(422, "Check the highlighted fields.", { id: "Bad" }), setError, [
      "name",
    ]);
    expect(setError).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith("Check the highlighted fields.");
  });

  it("shows anything else as a toast", () => {
    const error = vi.spyOn(toast, "error");
    showSaveError("oops", setError, ["name"]);
    expect(error).toHaveBeenCalledWith("Something went wrong. Try again.");
  });
});
