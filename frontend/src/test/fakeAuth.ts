/**
 * A stand-in for lib/auth.ts, so no unit test reaches a Supabase client (plan risk 2).
 * setup.ts swaps it in for every test file; tests change the session with the helpers below.
 */
import { useSyncExternalStore } from "react";
import { vi } from "vitest";
import type { SessionState } from "../lib/auth";

export const TEST_ACCESS_TOKEN = "test-access-token";

const SIGNED_IN: SessionState = { status: "signed-in", session: null };
const SIGNED_OUT: SessionState = { status: "signed-out", session: null };

let state: SessionState = SIGNED_IN;
const listeners = new Set<() => void>();

function setState(next: SessionState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Back to signed in, with the auth functions' calls and replies cleared. */
export function resetFakeAuth() {
  state = SIGNED_IN;
  signIn.mockReset().mockImplementation(async () => {
    setState(SIGNED_IN);
    return null;
  });
  signOut.mockClear();
  endSession.mockClear();
}

export function setSignedIn() {
  setState(SIGNED_IN);
}

export function setSignedOut() {
  setState(SIGNED_OUT);
}

export function useSession(): SessionState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export const signIn = vi.fn<(email: string, password: string) => Promise<string | null>>();
export const signOut = vi.fn(async () => setState(SIGNED_OUT));
export const endSession = vi.fn(async () => setState(SIGNED_OUT));
export const getAccessToken = vi.fn(async () =>
  state.status === "signed-in" ? TEST_ACCESS_TOKEN : null,
);
