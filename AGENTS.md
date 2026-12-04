# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Testing

- `npm test` runs every test: backend unit (pytest), frontend unit (Vitest) and end-to-end (Playwright, which starts the app itself on its own ports and database). It runs all three even if one fails, and exits non-zero if any test fails.
- Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
- Run `npm test` before calling a piece of work done, and fix failures until it passes.

Update `docs/STATUS.md` when you finish a piece of work
