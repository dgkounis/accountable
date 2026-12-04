import { execFileSync } from "node:child_process";
import { test as base, expect } from "@playwright/test";
import { DATABASE_URL, REPO_ROOT } from "./env";

/** Empty the test database and refill it with the sample data. */
export function resetDatabase(): void {
  execFileSync("uv", ["run", "python", "-m", "backend.app.seed"], {
    cwd: REPO_ROOT,
    env: { ...process.env, ACCOUNTABLE_DATABASE_URL: DATABASE_URL },
    stdio: "pipe",
  });
}

let lastFile: string | undefined;
const allowed: RegExp[] = [];

function isLocal(url: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("about:")) return true;
  const host = new URL(url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

/**
 * Every test fails if the browser console shows an error or the page asks for
 * anything outside localhost. The database is reset before each test file.
 */
export const test = base.extend<{ guard: void; allowConsoleError: (pattern: RegExp) => void }>({
  allowConsoleError: [
    async ({}, use) => {
      allowed.length = 0;
      await use((pattern: RegExp) => allowed.push(pattern));
    },
    { scope: "test" },
  ],
  guard: [
    async ({ page, allowConsoleError: _allow }, use, testInfo) => {
      if (testInfo.file !== lastFile) {
        resetDatabase();
        lastFile = testInfo.file;
      }
      const problems: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error" && !allowed.some((p) => p.test(msg.text()))) {
          problems.push(`Console error: ${msg.text()}`);
        }
      });
      page.on("pageerror", (err) => problems.push(`Page error: ${err.message}`));
      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (isLocal(url)) return route.continue();
        problems.push(`Request outside localhost: ${url}`);
        return route.abort();
      });
      await use();
      expect(problems, "console errors or outside requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
