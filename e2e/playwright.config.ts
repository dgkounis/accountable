import { defineConfig } from "@playwright/test";
import {
  API_PORT,
  AUTH_PORT,
  AUTH_URL,
  BASE_URL,
  DATABASE_URL,
  PUBLISHABLE_KEY,
  REPO_ROOT,
  SIGNED_IN_STATE,
  WEB_PORT,
} from "./env";

/**
 * Every server gets every setting it reads, so what's in .env makes no difference and nothing
 * reaches Supabase: sign-in goes to the stand-in, e2e/fake-auth.ts (decision 16).
 */
export default defineConfig({
  testDir: ".",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"]],
  outputDir: "../test-results",
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    // Signs in once through the sign-in screen; every other test reuses that session.
    { name: "setup", testMatch: "auth.setup.ts" },
    {
      name: "chrome",
      testMatch: "*.spec.ts",
      dependencies: ["setup"],
      use: { storageState: SIGNED_IN_STATE },
    },
  ],
  webServer: [
    {
      command: `node e2e/fake-auth.ts --port ${AUTH_PORT}`,
      cwd: REPO_ROOT,
      url: `${AUTH_URL}/auth/v1/.well-known/jwks.json`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      cwd: REPO_ROOT,
      // Every API route needs a token, so the backend is ready when this answers 401.
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      env: { DATABASE_URL, SUPABASE_URL: AUTH_URL },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      cwd: `${REPO_ROOT}/frontend`,
      url: BASE_URL,
      env: {
        ACCOUNTABLE_API_PORT: String(API_PORT),
        SUPABASE_URL: AUTH_URL,
        SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
