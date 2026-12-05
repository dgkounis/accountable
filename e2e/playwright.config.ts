import path from "node:path";
import { defineConfig } from "@playwright/test";
import { API_PORT, BASE_URL, DATABASE_URL, REPO_ROOT, WEB_PORT } from "./env";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // On CI, also an HTML report (uploaded when the run fails); locally, just the list
  reporter: process.env.CI
    ? [
        ["list"],
        ["html", { open: "never", outputFolder: path.join(REPO_ROOT, "playwright-report") }],
      ]
    : [["list"]],
  outputDir: "../test-results",
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      cwd: REPO_ROOT,
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      env: { ACCOUNTABLE_DATABASE_URL: DATABASE_URL },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      cwd: `${REPO_ROOT}/frontend`,
      url: BASE_URL,
      env: { ACCOUNTABLE_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
