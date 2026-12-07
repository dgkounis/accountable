import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { resetFakeAuth } from "./fakeAuth";

// No test reaches a Supabase client: every file gets the stand-in, signed in (plan risk 2).
vi.mock("../lib/auth", () => import("./fakeAuth"));

beforeEach(() => resetFakeAuth());
afterEach(() => cleanup());
