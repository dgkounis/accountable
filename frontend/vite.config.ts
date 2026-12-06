/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The backend port can be changed, so the end-to-end tests can run their own backend.
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";

export default defineConfig({
  plugins: [react()],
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
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts the app; schema.d.ts is generated types; src/test holds test helpers.
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/main.tsx", "src/api/schema.d.ts"],
      reporter: ["text-summary", "text"],
      skipFull: true,
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
