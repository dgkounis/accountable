/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { defineConfig } from "vite";

// The backend port can be changed, so the end-to-end tests can run their own backend.
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";

/**
 * The only two settings the browser gets (D14). They are named one by one rather than through
 * an env prefix, so a secret key added to .env later can never end up in the bundle.
 */
const BROWSER_SETTINGS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"] as const;

/** Each browser setting from the environment, or else from the root .env. */
function browserSettings(): Record<string, string> {
  const envFile = path.resolve(import.meta.dirname, "..", ".env");
  const fromFile = existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {};
  return Object.fromEntries(
    BROWSER_SETTINGS.map((name) => [name, process.env[name] ?? fromFile[name] ?? ""]),
  );
}

/** A build without them gives a page that can't start, so the build stops and says why. */
function requireBrowserSettings(settings: Record<string, string>) {
  const missing = BROWSER_SETTINGS.filter((name) => !settings[name]);
  if (missing.length) {
    throw new Error(
      `The build needs ${missing.join(" and ")}, in the environment or in .env (see .env.example).`,
    );
  }
}

/** Unit tests read no .env and never reach Supabase: the auth module is stubbed (risk 2). */
const TEST_SETTINGS = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
};

export default defineConfig(({ command, mode }) => {
  const settings = mode === "test" ? TEST_SETTINGS : browserSettings();
  if (command === "build") requireBrowserSettings(settings);
  return {
    plugins: [react()],
    define: {
      __SUPABASE_URL__: JSON.stringify(settings.SUPABASE_URL),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(settings.SUPABASE_PUBLISHABLE_KEY),
    },
    server: {
      port: 5173,
      proxy: {
        "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: true },
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
      // Stylesheets stay unprocessed, except read as text (?raw) by the token tests
      css: { include: [/\.css\?raw$/] },
      coverage: {
        provider: "v8",
        // The Stop hook passes its own folder, so it can run while another test run is going.
        reportsDirectory: process.env.ACCOUNTABLE_COVERAGE_DIR ?? "./coverage",
        include: ["src/**/*.{ts,tsx}"],
        // main.tsx only mounts the app; schema.d.ts is generated types; src/test holds test helpers.
        exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/main.tsx", "src/api/schema.d.ts"],
        reporter: ["text-summary", "text"],
        skipFull: true,
        thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
      },
    },
  };
});
