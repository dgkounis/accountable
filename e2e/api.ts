import { API_URL, AUTH_URL, TEST_USER } from "./env";

let token: string | undefined;

/** An access token for the test user, from the stand-in for Supabase Auth. */
export async function accessToken(): Promise<string> {
  if (token) return token;
  const response = await fetch(`${AUTH_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
  });
  if (!response.ok) throw new Error(`Signing in at the stand-in failed: ${response.status}`);
  token = ((await response.json()) as { access_token: string }).access_token;
  return token;
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path} failed: ${response.status}`);
  return response;
}

/** Read the test backend directly, so tests compare the screen with real figures (risk 5). */
export async function apiGet<T>(path: string): Promise<T> {
  return (await (await send("GET", path)).json()) as T;
}

export async function apiSend<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const money = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(n));
