import os from "node:os";
import path from "node:path";

/** Ports and database used only by the end-to-end tests, so they never touch your data. */
export const API_PORT = 8100;
export const WEB_PORT = 5174;
/** The stand-in for Supabase Auth (decision 16). `npm run dev:offline` runs it on 8001. */
export const AUTH_PORT = 8101;
export const BASE_URL = `http://localhost:${WEB_PORT}`;
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const AUTH_URL = `http://127.0.0.1:${AUTH_PORT}`;
/** The stand-in doesn't check it; the app needs one, as it would with real Supabase. */
export const PUBLISHABLE_KEY = "sb_publishable_offline_stand_in";
export const DB_FILE = path.join(os.tmpdir(), "accountable-e2e", "accountable.db");
export const DATABASE_URL = `sqlite:///${DB_FILE.replaceAll("\\", "/")}`;
export const REPO_ROOT = path.resolve(import.meta.dirname, "..");
/** Where the setup project saves the signed-in browser, for every other test to reuse. */
export const SIGNED_IN_STATE = path.join(REPO_ROOT, "test-results", ".auth", "test-user.json");

/** The one person the stand-in knows. Made up: it signs in nowhere else. */
export const TEST_USER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "test.user@accountable.example",
  password: "offline-test-password",
  name: "Alex Morgan",
};
