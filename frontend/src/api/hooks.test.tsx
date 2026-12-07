import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { localToday } from "../lib/format";
import { deal } from "../test/factories";
import { fakeApi } from "../test/fakeApi";
import {
  keys,
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDeleteActivity,
  useDeleteImpact,
  useDeleteRecord,
  useDeleteStageChange,
  useMe,
  useMeta,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  useSaveActivity,
  useSaveDeal,
  useSaveStageChange,
  useTimeline,
  useToday,
} from "./hooks";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup<T>(hook: () => T) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}

describe("reading", () => {
  it.each<[string, () => { data: unknown }]>([
    ["/me", () => useMe()],
    ["/meta", () => useMeta()],
    ["/dashboard", () => useDashboard()],
    ["/organizations", () => useOrganizations()],
    ["/organizations/3", () => useOrganization(3)],
    ["/contacts", () => useContacts()],
    ["/contacts/4", () => useContact(4)],
    ["/deals", () => useDeals()],
    ["/deals/5", () => useDeal(5)],
    ["/deals/5/timeline", () => useTimeline("deals", 5)],
    ["/contacts/4/delete-impact", () => useDeleteImpact("contacts", 4)],
  ])("loads %s", async (path, hook) => {
    fakeApi({ [`GET ${path}`]: { body: { loaded: path } } });
    const { result } = setup(hook);
    await waitFor(() => expect(result.current.data).toEqual({ loaded: path }));
  });

  it("asks for nothing until a record is chosen", () => {
    const backend = fakeApi();
    setup(() => useDeleteImpact("deals", null));
    setup(() => useDeal(5, false));
    expect(backend.calls).toEqual([]);
  });

  it("uses the backend's today once it's known, and the browser's until then", async () => {
    fakeApi({ "GET /meta": { body: { today: "2030-01-15" } } });
    const { result } = setup(() => useToday());
    expect(result.current).toBe(localToday());
    await waitFor(() => expect(result.current).toBe("2030-01-15"));
  });
});

describe("changing", () => {
  const newDeal = { name: "New", stage: "new" as const, value: 5_000 };
  const newActivity = { type: "call" as const, description: "Called", done: false, deal_id: 1 };

  it("adds a deal with POST and edits one with PATCH", async () => {
    const backend = fakeApi({
      "POST /deals": { body: deal(1) },
      "PATCH /deals/1": { body: deal(1) },
    });
    const { result } = setup(() => useSaveDeal());
    await act(() => result.current.mutateAsync({ body: newDeal }));
    await act(() => result.current.mutateAsync({ id: 1, body: { name: "Renamed" } }));
    expect(await backend.sent("POST", "/deals")).toEqual(newDeal);
    expect(await backend.sent("PATCH", "/deals/1")).toEqual({ name: "Renamed" });
  });

  it("logs and edits activities", async () => {
    const backend = fakeApi({
      "POST /activities": { body: {} },
      "PATCH /activities/2": { body: {} },
    });
    const { result } = setup(() => useSaveActivity());
    await act(() => result.current.mutateAsync({ body: newActivity }));
    await act(() => result.current.mutateAsync({ id: 2, body: { done: true } }));
    expect(await backend.sent("POST", "/activities")).toEqual(newActivity);
    expect(await backend.sent("PATCH", "/activities/2")).toEqual({ done: true });
  });

  it("edits and deletes stage changes and deletes activities", async () => {
    const backend = fakeApi({
      "PATCH /stage-changes/3": { body: {} },
      "DELETE /stage-changes/3": { status: 204 },
      "DELETE /activities/2": { status: 204 },
    });
    const save = setup(() => useSaveStageChange()).result;
    const removeStage = setup(() => useDeleteStageChange()).result;
    const removeActivity = setup(() => useDeleteActivity()).result;
    await act(() => save.current.mutateAsync({ id: 3, body: { description: "Moved" } }));
    await act(() => removeStage.current.mutateAsync(3));
    await act(() => removeActivity.current.mutateAsync(2));
    expect(backend.calls.map((c) => `${c.method} ${c.path}`)).toEqual(
      expect.arrayContaining([
        "PATCH /stage-changes/3",
        "DELETE /stage-changes/3",
        "DELETE /activities/2",
      ]),
    );
  });

  it("forgets a deleted record and refreshes the rest", async () => {
    fakeApi({ "DELETE /deals/5": { status: 204 } });
    const { client, result } = setup(() => useDeleteRecord("deals"));
    client.setQueryData(keys.record("deals", 5), deal(5));
    client.setQueryData(keys.list("deals"), [deal(5)]);
    await act(() => result.current.mutateAsync(5));
    expect(client.getQueryData(keys.record("deals", 5))).toBeUndefined();
    expect(client.getQueryState(keys.list("deals"))?.isInvalidated).toBe(true);
  });

  it("keeps everything when a delete fails", async () => {
    fakeApi({ "DELETE /deals/5": { status: 409, body: { detail: "In use" } } });
    const { client, result } = setup(() => useDeleteRecord("deals"));
    client.setQueryData(keys.record("deals", 5), deal(5));
    await act(() => result.current.mutateAsync(5).catch(() => undefined));
    expect(client.getQueryData(keys.record("deals", 5))).toEqual(deal(5));
  });
});

describe("moving a deal on the board (R18, D8)", () => {
  const today = "2026-12-03";

  it("shows the move at once and refreshes once it's saved", async () => {
    fakeApi({ "POST /deals/1/move": { body: deal(1, { stage: "qualified" }) } });
    const { client, result } = setup(() => useMoveDeal(today));
    client.setQueryData(keys.list("deals"), [deal(1), deal(2, { stage: "qualified" })]);
    act(() => result.current.mutate({ id: 1, stage: "qualified", index: 0 }));
    await waitFor(() =>
      expect(client.getQueryData<{ stage: string }[]>(keys.list("deals"))?.[0].stage).toBe(
        "qualified",
      ),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("puts the deals back and says so when the move fails", async () => {
    const error = vi.spyOn(toast, "error");
    fakeApi({ "POST /deals/1/move": { status: 500, body: {} } });
    const { client, result } = setup(() => useMoveDeal(today));
    const before = [deal(1), deal(2, { stage: "qualified" })];
    client.setQueryData(keys.list("deals"), before);
    act(() => result.current.mutate({ id: 1, stage: "qualified", index: 0 }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryData(keys.list("deals"))).toEqual(before);
    expect(error).toHaveBeenCalledWith("Couldn't move the deal. Try again.");
  });

  it("still says so when the board had no deals loaded", async () => {
    const error = vi.spyOn(toast, "error");
    fakeApi({ "POST /deals/1/move": "network error" });
    const { result } = setup(() => useMoveDeal(today));
    act(() => result.current.mutate({ id: 1, stage: "won", index: 0 }));
    await waitFor(() => expect(error).toHaveBeenCalled());
  });
});
