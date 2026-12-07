import { expect, vi } from "vitest";

type Reply = { status?: number; body?: unknown } | "network error";

interface Call {
  method: string;
  path: string;
  body: unknown;
  headers: Record<string, string>;
}

/**
 * Stand in for the backend: each route ("POST /deals") answers with a status and body.
 * Requests with no route never answer, so the reloads after a save leave pre-filled data alone.
 */
export function fakeApi(routes: Record<string, Reply> = {}) {
  const calls: Call[] = [];
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    calls.push({
      method,
      path,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      headers: { ...(init?.headers as Record<string, string> | undefined) },
    });
    const reply = routes[`${method} ${path}`];
    if (reply === undefined) return new Promise<Response>(() => {});
    if (reply === "network error") return Promise.reject(new TypeError("Failed to fetch"));
    const status = reply.status ?? 200;
    const text = status === 204 ? null : JSON.stringify(reply.body ?? {});
    return Promise.resolve(new Response(text, { status }));
  });
  vi.stubGlobal("fetch", fetchMock);

  const find = (method: string, path: string) =>
    calls.find((c) => c.method === method && c.path === path);

  return {
    calls,
    /** Wait for a request and give back the body it sent. */
    async sent(method: string, path: string): Promise<unknown> {
      await vi.waitFor(() => expect(find(method, path)).toBeDefined());
      return find(method, path)?.body;
    },
  };
}

/** A 422 reply in FastAPI's shape, one message for each field. */
export function invalid(fields: Record<string, string>) {
  return {
    status: 422,
    body: { detail: Object.entries(fields).map(([field, msg]) => ({ loc: ["body", field], msg })) },
  };
}
