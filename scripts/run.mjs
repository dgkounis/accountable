/**
 * Runs the npm scripts with the settings in .env (D1), the same way on Mac, Linux and Windows.
 *
 *     node scripts/run.mjs dev            the backend and frontend, on Supabase's sign-in
 *     node scripts/run.mjs dev:offline    the same on the local SQLite file, with the stand-in
 *                                         for Supabase Auth, needing no internet connection
 *     node scripts/run.mjs exec <command> any command, such as the seed or the build
 *
 * Values already in the environment win over .env, which is how the tests set their own.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import concurrently from "concurrently";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const ENV_FILE = path.join(REPO_ROOT, ".env");
const OFFLINE_AUTH_PORT = 8001;

const API = "uv run uvicorn backend.app.main:app --reload --reload-dir backend --port 8000";
const WEB = "npm run dev -w frontend -- --open";

function loadEnvFile() {
  if (!existsSync(ENV_FILE)) return;
  const values = parseEnv(readFileSync(ENV_FILE, "utf8"));
  for (const [name, value] of Object.entries(values)) {
    if (process.env[name] === undefined) process.env[name] = value;
  }
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

function requireSupabaseSettings() {
  const missing = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"].filter((name) => !process.env[name]);
  if (missing.length) {
    stop(
      `Sign-in needs ${missing.join(" and ")} in .env (see .env.example).\n` +
        "To run without a Supabase project or an internet connection: npm run dev:offline",
    );
  }
}

/** The local SQLite file and the stand-in for Supabase Auth, whatever .env says. */
function useOfflineSettings() {
  process.env.DATABASE_URL = "sqlite:///data/accountable.db";
  process.env.SUPABASE_URL = `http://127.0.0.1:${OFFLINE_AUTH_PORT}`;
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_offline_stand_in";
}

async function run(commands, options = {}) {
  const { result } = concurrently(commands, { cwd: REPO_ROOT, ...options });
  try {
    await result;
  } catch {
    process.exitCode = 1;
  }
}

function quote(arg) {
  return /[\s"]/.test(arg) ? `"${arg.replaceAll('"', '\\"')}"` : arg;
}

const [mode, ...rest] = process.argv.slice(2);
loadEnvFile();

if (mode === "dev") {
  requireSupabaseSettings();
  await run(
    [
      { command: API, name: "api", prefixColor: "cyan" },
      { command: WEB, name: "web", prefixColor: "green" },
    ],
    { killOthersOn: ["failure"] },
  );
} else if (mode === "dev:offline") {
  useOfflineSettings();
  await run(
    [
      {
        command: `node e2e/fake-auth.ts --port ${OFFLINE_AUTH_PORT}`,
        name: "auth",
        prefixColor: "magenta",
      },
      { command: API, name: "api", prefixColor: "cyan" },
      { command: WEB, name: "web", prefixColor: "green" },
    ],
    { killOthersOn: ["failure"] },
  );
} else if (mode === "exec" && rest.length) {
  await run([{ command: rest.map(quote).join(" ") }], { raw: true });
} else {
  stop("Usage: node scripts/run.mjs dev | dev:offline | exec <command>");
}
