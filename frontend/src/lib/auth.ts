/**
 * Signing in and out through Supabase Auth (R27, D14). supabase-js keeps the session in
 * localStorage and refreshes the access token before it runs out. The browser holds only the
 * publishable key, which Vite puts in at build time (vite.config.ts).
 */
import {
  createClient,
  isAuthApiError,
  type Session,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_PUBLISHABLE_KEY__: string;

export const WRONG_CREDENTIALS = "Email or password is wrong.";
export const UNREACHABLE =
  "Couldn't reach the sign-in service. Check your connection and try again.";

export interface SessionState {
  status: "loading" | "signed-in" | "signed-out";
  session: Session | null;
}

let state: SessionState = { status: "loading", session: null };
const listeners = new Set<() => void>();
let client: SupabaseClient | null = null;

function setState(next: SessionState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** The Supabase client, made the first time it's needed. */
function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
    // Called once with the saved session, then on every sign-in, refresh and sign-out.
    client.auth.onAuthStateChange((_event, session) => {
      setState({ status: session ? "signed-in" : "signed-out", session });
    });
  }
  return client;
}

function subscribe(listener: () => void) {
  supabase();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether someone is signed in in this browser, re-rendering when that changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Sign in with an email and password. Gives back the message to show, or null on success. */
export async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const { error } = await supabase().auth.signInWithPassword({ email, password });
    if (!error) return null;
    return isAuthApiError(error) ? WRONG_CREDENTIALS : UNREACHABLE;
  } catch {
    return UNREACHABLE;
  }
}

/** Sign out everywhere; if Supabase can't be reached, at least in this browser. */
export async function signOut(): Promise<void> {
  const { error } = await supabase().auth.signOut();
  if (error) await endSession();
}

/** End the session in this browser only, as when the backend refuses the token. */
export async function endSession(): Promise<void> {
  await supabase().auth.signOut({ scope: "local" });
}

/** The current access token, refreshed first if it has run out, or null when signed out. */
export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}
