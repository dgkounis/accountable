import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimelineEntry } from "../api/types";
import { ActivityForm } from "../forms/ActivityForm";
import { renderWithProviders } from "../test/render";
import { ActivityComposer } from "./ActivityComposer";
import { StageChangeDialog } from "./StageChangeDialog";
import { PRIYA } from "../test/factories";

/** Answer each save with `{}` and capture what was sent; leave the reloads after it waiting. */
function captureSaves() {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
    init?.method === "POST" || init?.method === "PATCH"
      ? Promise.resolve(new Response("{}", { status: 200 }))
      : new Promise<Response>(() => {}),
  );
  vi.stubGlobal("fetch", fetchMock);
  return async () => {
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    return JSON.parse(String(init.body));
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("activity times (R4, R17)", () => {
  it("logs an activity at the time it's saved, not when the page was opened", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-03T09:00:00Z"));
    const sent = captureSaves();
    renderWithProviders(<ActivityComposer target={{ contact_id: 7 }} />);
    vi.setSystemTime(new Date("2026-12-03T14:30:00Z"));
    await userEvent.type(screen.getByLabelText("Description"), "Called about pricing");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect((await sent()).occurred_at).toBe("2026-12-03T14:30:00.000Z");
  });

  it("keeps an activity's exact time when only its wording is edited", async () => {
    const sent = captureSaves();
    const entry: TimelineEntry = {
      kind: "activity",
      by: PRIYA,
      id: 3,
      at: "2026-12-01T10:00:30.500Z",
      description: "Old wording",
      type: "call",
      follow_up_date: null,
      done: false,
      contact: null,
      deal: null,
      from_stage: null,
      to_stage: null,
    };
    renderWithProviders(<ActivityForm entry={entry} onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText("Description"), " and more");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const body = await sent();
    expect(body.description).toBe("Old wording and more");
    expect(body).not.toHaveProperty("occurred_at");
  });

  it("keeps a stage change's exact time when only its wording is edited", async () => {
    const sent = captureSaves();
    const entry: TimelineEntry = {
      kind: "stage_change",
      by: PRIYA,
      id: 4,
      at: "2026-12-01T10:00:30.500Z",
      description: "Moved from New to Qualified",
      type: null,
      follow_up_date: null,
      done: null,
      contact: null,
      deal: null,
      from_stage: "new",
      to_stage: "qualified",
    };
    renderWithProviders(<StageChangeDialog entry={entry} onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText("Wording"), " after the demo");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const body = await sent();
    expect(body.description).toBe("Moved from New to Qualified after the demo");
    expect(body).not.toHaveProperty("changed_at");
  });
});
