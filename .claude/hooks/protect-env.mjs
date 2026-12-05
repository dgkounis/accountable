// PreToolUse hook: blocks any edit to .env (and .env.*, except .env.example).
// File tools are checked by the file's name. A shell command can't be told
// apart as reading or writing, so any shell command that names .env is blocked.
import { readFileSync } from "node:fs";
import path from "node:path";

const ENV_NAME = /^\.env(\.[\w-]+)?$/i;
const ENV_IN_COMMAND = /(?:^|[^\w.-])(\.env(?:\.[\w-]+)?)(?![\w-])/gi;
const ALLOWED = ".env.example";

function isEnvPath(filePath) {
  const name = path.win32.basename(filePath);
  return ENV_NAME.test(name) && name.toLowerCase() !== ALLOWED;
}

function commandNamesEnv(command) {
  for (const match of command.matchAll(ENV_IN_COMMAND)) {
    if (match[1].toLowerCase() !== ALLOWED) return true;
  }
  return false;
}

function blockReason({ tool_input: input = {} }) {
  const filePath = input.file_path ?? input.notebook_path ?? input.path;
  if (typeof filePath === "string" && isEnvPath(filePath)) {
    return `Blocked: ${filePath} holds this computer's secrets, and the agent may not edit it. Ask the user to change it themselves.`;
  }
  if (typeof input.command === "string" && commandNamesEnv(input.command)) {
    return "Blocked: this command names .env, which holds this computer's secrets. The agent may not touch .env from the shell. Ask the user to change it themselves, or write the command without naming .env.";
  }
  return null;
}

const reason = blockReason(JSON.parse(readFileSync(0, "utf8")));
if (reason) {
  process.stderr.write(reason + "\n");
  process.exit(2);
}
