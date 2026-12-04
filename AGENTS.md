# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it's the authority for what the product is
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards every change follows
- `docs/STATUS.md`: what's done so far

## Changes

- Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it's built).
- Read only the current change's folder, the one named after the current branch. Don't read other change folders: they're history, and `docs/spec.md` already describes what they did.
- A change updates `docs/spec.md` so it describes the product with the change in it, as it will be once the change merges.

## Testing

- `npm test` runs every test: backend unit (pytest), frontend unit (Vitest) and end-to-end (Playwright, which starts the app itself on its own ports and database). It runs all three even if one fails, and exits non-zero if any test fails.
- Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
- Run `npm test` before calling a piece of work done, and fix failures until it passes.

Update `docs/STATUS.md` when you finish a piece of work
