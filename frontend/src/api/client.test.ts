import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeApi, invalid } from "../test/fakeApi";
import { ApiError, api, errorMessage } from "./client";

afterEach(() => vi.unstubAllGlobals());

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe("the API client", () => {
  it("reads the JSON the backend sends", async () => {
    fakeApi({ "GET /meta": { body: { today: "2026-12-03" } } });
    expect(await api("GET", "/meta")).toEqual({ today: "2026-12-03" });
  });

  it("sends a body as JSON", async () => {
    const backend = fakeApi({ "POST /organizations": { body: { id: 1 } } });
    await api("POST", "/organizations", { name: "Acme" });
    expect(await backend.sent("POST", "/organizations")).toEqual({ name: "Acme" });
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
  });

  it("gives nothing back for an empty reply", async () => {
    fakeApi({ "DELETE /deals/4": { status: 204 } });
    expect(await api("DELETE", "/deals/4")).toBeUndefined();
  });

  it("says so when the backend can't be reached", async () => {
    fakeApi({ "GET /deals": "network error" });
    const error = await failure(api("GET", "/deals"));
    expect(error.status).toBe(0);
    expect(error.message).toBe("Couldn't reach Accountable. Check that it's still running.");
  });

  it("puts validation messages on their fields, keeping the first for each", async () => {
    fakeApi({
      "POST /contacts": {
        status: 422,
        body: {
          detail: [
            { loc: ["body", "email"], msg: "Enter a valid email" },
            { loc: ["body", "email"], msg: "A second message" },
            { loc: ["body", "name"], msg: "Enter a name" },
          ],
        },
      },
    });
    const error = await failure(api("POST", "/contacts", {}));
    expect(error.status).toBe(422);
    expect(error.message).toBe("Check the highlighted fields.");
    expect(error.fieldErrors).toEqual({ email: "Enter a valid email", name: "Enter a name" });
  });

  it("shows the backend's own message for other errors", async () => {
    fakeApi({ "GET /deals/9": { status: 404, body: { detail: "Deal not found" } } });
    const error = await failure(api("GET", "/deals/9"));
    expect(error.status).toBe(404);
    expect(error.message).toBe("Deal not found");
  });

  it("falls back to a general message when the error has no words", async () => {
    fakeApi({ "GET /deals": { status: 500, body: { detail: [] } } });
    expect((await failure(api("GET", "/deals"))).message).toBe("Something went wrong. Try again.");
  });

  it("copes with an error reply that isn't JSON", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("Bad gateway", { status: 502 })));
    const error = await failure(api("GET", "/deals"));
    expect(error.status).toBe(502);
    expect(error.message).toBe("Something went wrong. Try again.");
  });

  it("treats a 422 without field details as a general error", async () => {
    fakeApi({ "POST /deals": { status: 422, body: { detail: "Pick a stage" } } });
    const error = await failure(api("POST", "/deals", {}));
    expect(error.message).toBe("Pick a stage");
    expect(error.fieldErrors).toEqual({});
  });

  it("builds field errors with the helper's shape", async () => {
    fakeApi({ "POST /deals": invalid({ value: "Enter a value" }) });
    expect((await failure(api("POST", "/deals", {}))).fieldErrors).toEqual({
      value: "Enter a value",
    });
  });
});

describe("error messages", () => {
  it("uses an error's own message", () => {
    expect(errorMessage(new Error("Deal not found"))).toBe("Deal not found");
  });

  it("falls back for anything that isn't an error", () => {
    expect(errorMessage("oops")).toBe("Something went wrong. Try again.");
  });
});
