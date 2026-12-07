/**
 * A small fetch wrapper for the backend's JSON API. Every request carries the access token and
 * the browser's local date (D14, decision 10); a 401 ends the session in this browser, which
 * brings back the sign-in screen (R27).
 */
import { endSession, getAccessToken } from "../lib/auth";
import { localToday } from "../lib/format";

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

interface ValidationItem {
  loc: (string | number)[];
  msg: string;
}

async function headers(body: unknown): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return {
    "X-Local-Date": localToday(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  };
}

export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await headers(body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach Accountable. Check that it's still running.");
  }
  if (response.status === 401) {
    await endSession();
    throw new ApiError(401, "Sign in to continue");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 422 && Array.isArray(data?.detail)) {
      const fieldErrors: FieldErrors = {};
      for (const item of data.detail as ValidationItem[]) {
        const field = String(item.loc[item.loc.length - 1]);
        fieldErrors[field] ??= item.msg;
      }
      throw new ApiError(422, "Check the highlighted fields.", fieldErrors);
    }
    const detail =
      typeof data?.detail === "string" ? data.detail : "Something went wrong. Try again.";
    throw new ApiError(response.status, detail);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
