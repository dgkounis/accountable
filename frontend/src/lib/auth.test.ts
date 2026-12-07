/**
 * The real sign-in module, with supabase-js talking to a stubbed fetch: nothing reaches
 * Supabase. Every other test file uses the stand-in in src/test/fakeAuth.ts.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.unmock("./auth");

type Auth = typeof import("./auth");

const AUTH = "http://supabase.test/auth/v1";

function base64url(value: object) {
  return btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

const expiresAt = Math.floor(Date.now() / 1000) + 3600;
const ACCESS_TOKEN = `${base64url({ alg: "ES256", typ: "JWT" })}.${base64url({
  sub: "user-priya",
  exp: expiresAt,
  aud: "authenticated",
  role: "authenticated",
})}.signature`;

const SESSION = {
  access_token: ACCESS_TOKEN,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expiresAt,
  refresh_token: "refresh-1",
  user: { id: "user-priya", aud: "authenticated", email: "priya@example.com" },
};

type Reply = { status: number; body?: unknown } | "network error";

function stubSupabase(routes: Record<string, Reply>) {
  const requests: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input).replace(AUTH, "");
      const route = `${init?.method ?? "GET"} ${url}`;
      requests.push(route);
      const reply = routes[route];
      if (reply === "network error") throw new TypeError("Failed to fetch");
      if (!reply) return new Response(null, { status: 404 });
      const body = reply.body === undefined ? null : JSON.stringify(reply.body);
      return new Response(body, {
        status: reply.status,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  return requests;
}

let auth: Auth;

beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  auth = await import("./auth");
});

afterEach(() => vi.unstubAllGlobals());

describe("signing in (R27, D13)", () => {
  it("says the email or password is wrong, without saying which", async () => {
    stubSupabase({
      "POST /token?grant_type=password": {
        status: 400,
        body: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" },
      },
    });
    expect(await auth.signIn("priya@example.com", "wrong")).toBe("Email or password is wrong.");
  });

  it("says so when the sign-in service can't be reached", async () => {
    stubSupabase({ "POST /token?grant_type=password": "network error" });
    expect(await auth.signIn("priya@example.com", "secret")).toBe(
      "Couldn't reach the sign-in service. Check your connection and try again.",
    );
  });

  it("follows signing in and out, and gives the access token while signed in", async () => {
    const requests = stubSupabase({
      "POST /token?grant_type=password": { status: 200, body: SESSION },
      "POST /logout?scope=global": { status: 204 },
    });
    const { result } = renderHook(() => auth.useSession());
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    expect(await auth.getAccessToken()).toBeNull();

    await act(async () => {
      expect(await auth.signIn("priya@example.com", "secret")).toBeNull();
    });
    await waitFor(() => expect(result.current.status).toBe("signed-in"));
    expect(await auth.getAccessToken()).toBe(ACCESS_TOKEN);

    await act(() => auth.signOut());
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    expect(requests).toContain("POST /logout?scope=global");
  });

  it("still signs out in this browser when Supabase can't be reached", async () => {
    stubSupabase({
      "POST /token?grant_type=password": { status: 200, body: SESSION },
      "POST /logout?scope=global": "network error",
    });
    const { result } = renderHook(() => auth.useSession());
    await act(async () => {
      await auth.signIn("priya@example.com", "secret");
    });
    await waitFor(() => expect(result.current.status).toBe("signed-in"));
    await act(() => auth.signOut());
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
  });

  it("ends the session in this browser only, not everywhere", async () => {
    const requests = stubSupabase({
      "POST /token?grant_type=password": { status: 200, body: SESSION },
    });
    const { result } = renderHook(() => auth.useSession());
    await act(async () => {
      await auth.signIn("priya@example.com", "secret");
    });
    await act(() => auth.endSession());
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
    expect(requests).not.toContain("POST /logout?scope=global");
  });
});
