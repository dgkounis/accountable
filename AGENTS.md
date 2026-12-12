# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It's a short summary of the whole product as it stands today, with an index of the area files in `docs/specs/` (such as `docs/specs/deals.md`) that hold the detail. Together they're the spec, the authority for what the product is. After `docs/spec.md`, read only the area files the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards every change follows
- `docs/STATUS.md`: what's done so far

## Changes

- Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it's built).
- Read only the current change's folder, the one named after the current branch. Don't read other change folders: they're history, and the spec already describes what they did.
- A change keeps the spec files it affects up to date in the same change, so they describe the product with the change in it, as it will be once the change merges. That's every area file in `docs/specs/` whose area it changes, and `docs/spec.md` too when the change alters the summary, or adds, renames or moves an area file or an ID (keep its index in step). Detail goes in the area files, not in `docs/spec.md`.
- Before calling a change done, check the docs against what was built, not what was planned: the spec names every token, file, endpoint and kind of test the change adds, wherever it already lists such things (D4 tokens in `docs/specs/look.md`, the file layout in D11 in `docs/specs/platform.md`, the endpoints in D3 in `docs/specs/data-and-api.md`, the Testing section D12 in `docs/specs/testing.md`), and the plan and `docs/STATUS.md` match the code. Every difference listed under the plan's "As built" that changes what the product does is in the spec too: the plan is history, the spec is the authority. Docs that drift from the code have come up in every review so far.

## Testing

- `npm test` runs every test: backend unit (pytest), frontend unit (Vitest) and end-to-end (Playwright, which starts the app itself on its own ports and database). It runs all three even if one fails, and exits non-zero if any test fails.
- Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
- `npm test` also measures unit test coverage and fails below 80% for the backend or the frontend.

## Checks

- `npm run check` runs every check and fails if any fails: gitleaks (every commit on every branch, plus the working copy, allowing the git-ignored `.env` and Playwright's `test-results/` and `playwright-report/`), Prettier, ESLint (recommended TypeScript, React Hooks and accessibility rules, complexity at most 15), tsc, ruff format, ruff check (C901 complexity at most 15), ty, then `npm test` with coverage.
- `npm run check:quick` runs the same checks without the end-to-end tests.
- `npm run format` fixes the formatting (Prettier and ruff format).
- Run `npm run check` before calling a piece of work done, and fix failures until it passes. Fix what a check finds instead of weakening a rule: no disable comments and no loosened settings. If a rule doesn't suit the project, ask first.

## Hooks

- A lefthook pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks. Fix what it finds instead of skipping it.
- When you finish a turn, a Claude Code hook runs `npm run check:quick` and sends any failure back to you once. Fix it before you stop.
- A Claude Code hook blocks edits to `.env` and any shell command that names it. The user edits `.env` themselves; to mention it in a file, use the file tools, not the shell.

## Subagents

- `reviewer` (`.claude/agents/reviewer.md`, Sonnet): reviews a branch, commit or range against `docs/REVIEW.md` and reports findings by severity. It only reads: a hook in its file (`.claude/hooks/read-only-bash.mjs`) blocks any shell command that isn't on a list of read-only commands.
- `ui-check` (`.claude/agents/ui-check.md`, Sonnet): with the app running, opens each page through the Playwright MCP server, screenshots it into the git-ignored `.playwright-mcp/`, and reports what's off-brand or broken against the brand skill and the spec (`docs/spec.md` and its area files). A hook in its file (`.claude/hooks/ui-check-guard.mjs`) blocks any tool that edits files or runs commands, and any file a browser tool would write outside `.playwright-mcp/`.

## CI

- `.github/workflows/ci.yml` runs gitleaks, then `npm run check:quick`, on every push to any branch. It leaves out the end-to-end tests, so run `npm run check` locally before calling work done. It uses no secrets; keep it that way.

## Deploy

- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

Update `docs/STATUS.md` when you finish a piece of work
