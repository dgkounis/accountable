import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimelineEntry } from "../api/types";
import { fakeApi } from "../test/fakeApi";
import { renderWithProviders } from "../test/render";
import { ConfirmDelete } from "./ConfirmDelete";
import { ConfirmEntryDelete } from "./ConfirmEntryDelete";
import { DoneCheckbox } from "./DoneCheckbox";
import { PRIYA } from "../test/factories";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const acme = { kind: "organizations" as const, id: 3, name: "Acme" };

describe("deleting a record (R11, D5)", () => {
  it("asks first with the real counts, then deletes and says so", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({
      "GET /organizations/3/delete-impact": { body: { contacts: 2, deals: 1 } },
      "DELETE /organizations/3": { status: 204 },
    });
    const onClose = vi.fn();
    const onDeleted = vi.fn();
    renderWithProviders(<ConfirmDelete target={acme} onClose={onClose} onDeleted={onDeleted} />);
    expect(screen.getByRole("alertdialog", { name: "Delete Acme?" })).toBeInTheDocument();
    expect(screen.getByText("Checking linked records...")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "Its 2 contacts and 1 deal will be kept, with no organization. This can't be undone.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await backend.sent("DELETE", "/organizations/3");
    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
    expect(success).toHaveBeenCalledWith("Organization deleted");
  });

  it("says why when the delete fails, and keeps the dialog open", async () => {
    const error = vi.spyOn(toast, "error");
    fakeApi({
      "GET /deals/8/delete-impact": { body: { activities: 0 } },
      "DELETE /deals/8": { status: 409, body: { detail: "That deal changed. Refresh the page." } },
    });
    const onClose = vi.fn();
    renderWithProviders(
      <ConfirmDelete target={{ kind: "deals", id: 8, name: "Fleet" }} onClose={onClose} />,
    );
    await screen.findByText("This also deletes its stage history. This can't be undone.");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith("That deal changed. Refresh the page."),
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says so when the linked records can't be counted", async () => {
    fakeApi({ "GET /contacts/4/delete-impact": { status: 404, body: { detail: "Not found" } } });
    renderWithProviders(
      <ConfirmDelete target={{ kind: "contacts", id: 4, name: "Priya" }} onClose={() => {}} />,
    );
    expect(await screen.findByText("Not found")).toBeInTheDocument();
  });

  it("shows that it's deleting", async () => {
    fakeApi({ "GET /organizations/3/delete-impact": { body: { contacts: 0, deals: 0 } } });
    renderWithProviders(<ConfirmDelete target={acme} onClose={() => {}} />);
    await screen.findByText("This can't be undone.");
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("button", { name: "Deleting..." })).toBeDisabled();
  });

  it("closes on Cancel", async () => {
    fakeApi({ "GET /organizations/3/delete-impact": { body: { contacts: 0, deals: 0 } } });
    const onClose = vi.fn();
    renderWithProviders(<ConfirmDelete target={acme} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows nothing without a record to delete", () => {
    renderWithProviders(<ConfirmDelete target={null} onClose={() => {}} />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

function entry(fields: Partial<TimelineEntry>): TimelineEntry {
  return {
    kind: "activity",
    by: PRIYA,
    id: 2,
    at: "2026-12-01T10:00:00Z",
    description: "Called about pricing",
    type: "call",
    ...fields,
  };
}

describe("deleting a timeline entry (R11)", () => {
  it("deletes an activity", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({ "DELETE /activities/2": { status: 204 } });
    const onClose = vi.fn();
    renderWithProviders(<ConfirmEntryDelete entry={entry({})} onClose={onClose} />);
    expect(screen.getByRole("alertdialog", { name: "Delete this activity?" })).toBeInTheDocument();
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await backend.sent("DELETE", "/activities/2");
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(success).toHaveBeenCalledWith("Activity deleted");
  });

  it("deletes a stage change, saying the deal keeps its stage", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({ "DELETE /stage-changes/5": { status: 204 } });
    renderWithProviders(
      <ConfirmEntryDelete
        entry={entry({ kind: "stage_change", id: 5, description: "Moved to Won" })}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("alertdialog", { name: "Delete this stage change?" })).toBeVisible();
    expect(
      screen.getByText(
        "The deal keeps its stage, probability and close date. This can't be undone.",
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await backend.sent("DELETE", "/stage-changes/5");
    await vi.waitFor(() => expect(success).toHaveBeenCalledWith("Stage change deleted"));
  });

  it("says why when the delete fails", async () => {
    const error = vi.spyOn(toast, "error");
    fakeApi({ "DELETE /activities/2": "network error" });
    const onClose = vi.fn();
    renderWithProviders(<ConfirmEntryDelete entry={entry({})} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "Couldn't reach Accountable. Check that it's still running.",
      ),
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Cancel", async () => {
    const onClose = vi.fn();
    renderWithProviders(<ConfirmEntryDelete entry={entry({})} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("the Done checkbox (R10, R17)", () => {
  it("marks a follow-up done", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({ "PATCH /activities/2": { body: {} } });
    renderWithProviders(<DoneCheckbox activityId={2} done={false} label="Call Priya" />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Mark done: Call Priya" }));
    expect(await backend.sent("PATCH", "/activities/2")).toEqual({ done: true });
    await vi.waitFor(() => expect(success).toHaveBeenCalledWith("Marked done"));
  });

  it("marks a done follow-up not done", async () => {
    const success = vi.spyOn(toast, "success");
    const backend = fakeApi({ "PATCH /activities/2": { body: {} } });
    renderWithProviders(<DoneCheckbox activityId={2} done label="Call Priya" />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Mark not done: Call Priya" }));
    expect(await backend.sent("PATCH", "/activities/2")).toEqual({ done: false });
    await vi.waitFor(() => expect(success).toHaveBeenCalledWith("Marked not done"));
  });

  it("says why when saving fails", async () => {
    const error = vi.spyOn(toast, "error");
    fakeApi({ "PATCH /activities/2": { status: 404, body: { detail: "Activity not found" } } });
    renderWithProviders(<DoneCheckbox activityId={2} done={false} label="Call Priya" />);
    await userEvent.click(screen.getByRole("checkbox"));
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith("Activity not found"));
  });
});
