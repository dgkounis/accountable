// Stop hook: runs `npm run check:quick` when the agent finishes a turn.
// On a failure it blocks the stop (exit 2) and sends the failing checks' output
// back to the agent to fix. It blocks only once: when the agent is already
// continuing because of this hook (stop_hook_active), it lets it stop.
//
// The coverage files go to a temporary folder of the hook's own: a test run the
// agent left going in the background writes the usual ones, and two runs writing
// the same coverage files at once fail (pytest-cov's .coverage, Vitest's lock on
// its coverage folder).
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const MAX_LINES_PER_CHECK = 120;
const MAX_LINES_FALLBACK = 200;

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0);

const coverageDir = mkdtempSync(path.join(tmpdir(), "accountable-stop-hook-"));
const run = spawnSync("npm run check:quick", {
  shell: true,
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  encoding: "utf8",
  maxBuffer: 256 * 1024 * 1024,
  env: {
    ...process.env,
    FORCE_COLOR: "0",
    NO_COLOR: "1",
    COVERAGE_FILE: path.join(coverageDir, ".coverage"),
    ACCOUNTABLE_COVERAGE_DIR: path.join(coverageDir, "frontend"),
  },
});
rmSync(coverageDir, { recursive: true, force: true });
if (run.status === 0) process.exit(0);

const ansiColor = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const output = `${run.stdout ?? ""}${run.stderr ?? ""}`.replace(ansiColor, "");
const lines = output.split(/\r?\n/);

// concurrently prefixes each line with [check] and ends with
// "[check] npm run ... exited with code N" for each check.
const failed = [...output.matchAll(/^\[([\w-]+)\] .* exited with code (?!0\b)\d+/gm)].map(
  (m) => m[1],
);

const report = failed.length
  ? failed
      .map((name) => {
        const own = lines.filter((line) => line.startsWith(`[${name}] `));
        return own.slice(-MAX_LINES_PER_CHECK).join("\n");
      })
      .join("\n\n")
  : lines.slice(-MAX_LINES_FALLBACK).join("\n");

const names = failed.length ? failed.join(", ") : "unknown (see the output)";
process.stderr.write(
  `npm run check:quick failed. Failing checks: ${names}. Fix the causes (don't weaken a rule), then finish.\n\n${report}\n`,
);
process.exit(2);
