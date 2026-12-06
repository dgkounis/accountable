// PreToolUse hook for the ui-check subagent, so it can't change the project:
// - tools that edit files, run shell commands or run code outside the page are blocked
// - every file a browser tool writes (its `filename`) must be inside .playwright-mcp/,
//   which git ignores. The Playwright MCP server resolves relative names against the
//   project root, so a bare name would land there and could overwrite code.
// - a screenshot must name its file, so it never falls back to the server's own folder
import { readFileSync } from "node:fs";
import path from "node:path";

const SCREENSHOT_FOLDER = ".playwright-mcp";
const WRITING_TOOLS = new Set([
  "Bash",
  "Edit",
  "MultiEdit",
  "NotebookEdit",
  "PowerShell",
  "Write",
  "mcp__playwright__browser_file_upload",
  "mcp__playwright__browser_run_code_unsafe",
]);

function isInsideScreenshotFolder(projectDir, filename) {
  const folder = path.resolve(projectDir, SCREENSHOT_FOLDER);
  const target = path.resolve(projectDir, filename);
  const relative = path.relative(folder, target);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function blockReason({ tool_name: tool, tool_input: input = {}, cwd }) {
  if (WRITING_TOOLS.has(tool)) {
    return `Blocked: ui-check doesn't change the project, so it can't use ${tool}. Report what you found instead.`;
  }
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? cwd;
  const { filename } = input;
  if (tool === "mcp__playwright__browser_take_screenshot" && !filename) {
    return `Blocked: give the screenshot a filename inside ${SCREENSHOT_FOLDER}/, such as ${SCREENSHOT_FOLDER}/dashboard-light.png.`;
  }
  if (typeof filename === "string" && !isInsideScreenshotFolder(projectDir, filename)) {
    return `Blocked: ${filename} is outside ${SCREENSHOT_FOLDER}/. ui-check saves files only in ${SCREENSHOT_FOLDER}/ (git-ignored), such as ${SCREENSHOT_FOLDER}/dashboard-light.png.`;
  }
  return null;
}

const reason = blockReason(JSON.parse(readFileSync(0, "utf8")));
if (reason) {
  process.stderr.write(reason + "\n");
  process.exit(2);
}
