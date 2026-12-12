# Status

The MVP in `docs/changes/mvp/plan.md` is built and every automated test passes, but it isn't done yet: success criterion 8 in `docs/changes/mvp/intent.md` needs a person to walk through the whole app in Chrome first (see "Checks by hand" below, where three items are still open). `docs/spec.md` summarizes the whole product, with an index of the area files in `docs/specs/` that hold the detail. The MVP's own intent and plan are in `docs/changes/mvp/`.

The `multi-user` change (sign-in, search and a user menu, on Supabase and Render; `docs/changes/multi-user/intent.md`) is built and every automated test passes. What's left is the checks by hand against a real Supabase project and the first deploy to Render (see "Checks by hand", under "Multi-user").

## Before you start

Install these once:

- Node.js 24 or later (with npm)
- [uv](https://docs.astral.sh/uv/), which also installs Python 3.12 for you
- Google Chrome (the end-to-end tests use it)
- [gitleaks](https://github.com/gitleaks/gitleaks#installing), for `npm run check` (on Windows: `winget install Gitleaks.Gitleaks`, then open a new terminal)

For `npm run dev`, a Supabase project (not needed for `npm run dev:offline` or the tests):

- Under Authentication, JWT signing keys must be asymmetric (ECC P-256 or RSA), the default for new projects. The backend checks tokens against the project's public keys and accepts only ES256 and RS256.
- Under Authentication, Users, add each person with an email, a password and a "Display name" (in the user's metadata, `display_name`). With no display name, their email is shown instead. There's no sign-up page.
- Under Authentication, Sign In / Providers, turn off "Allow new users to sign up" and save. This one is required: the publishable key is in the page, so with sign-ups on, anyone could make an account through Supabase's API, and the backend accepts every account in the project (D14).
- Copy `.env.example` to `.env` and fill in the three settings: `DATABASE_URL` (the session pooler connection string), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. `.env` is git-ignored.

## Install

From the repo root:

```
npm install
uv sync
```

The first `npm run dev`, `npm test` or `npm run seed` also runs `uv sync` by itself, so the second line is optional.

## Run

```
npm run dev
```

This starts the backend on port 8000 and the frontend on port 5173 with the settings in `.env`, and opens the browser on the sign-in screen. It stops with a message if `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` is missing. The first start runs the migrations on the database in `DATABASE_URL` (or `data/accountable.db` when it's empty) and loads the sample data into an empty one. Stop with Ctrl+C.

```
npm run dev:offline
```

The same with no internet connection and no Supabase project: it uses `data/accountable.db`, whatever `.env` says, and starts the stand-in for Supabase Auth (`e2e/fake-auth.ts`) on port 8001. Sign in as the test user, `test.user@accountable.example` with the password `offline-test-password` (shown as "Alex Morgan"). Those details are made up and work only with the stand-in.

To run it the way Render does: `npm run build`, then `npm start` serves the built frontend and the API together on port 8000.

## Test

```
npm test
```

This runs the backend tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright in Chrome) one after another. It runs all three even when one fails, and fails if any test fails. The end-to-end tests start their own backend (port 8100), frontend (port 5174) and stand-in for Supabase Auth (port 8101) on a temporary database, so they never touch your data or reach Supabase, and can run while `npm run dev` is running. They sign in once through the sign-in screen (`e2e/auth.setup.ts`) and reuse that session. No test reads `.env`.

To run one suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

## Check

```
npm run check
```

This runs every check, one after another, and fails if any fails: gitleaks (every commit on every branch, and the working copy, allowing the git-ignored `.env` and Playwright's `test-results/` and `playwright-report/`, whose traces hold the Vite dev server's random token), Prettier, ESLint, tsc, ruff format, ruff check, ty, then all the tests. The backend and frontend unit tests fail below 80% coverage. `npm run check:quick` runs the same checks without the end-to-end tests, and `npm run format` fixes the formatting.

## Hooks

- **Pre-commit (lefthook, `lefthook.yml`):** `npm install` installs it. On each commit it formats the staged files (Prettier, ruff format) and stages the fixes, then runs ESLint, tsc, ruff check, ty and gitleaks on what's staged. It skips the tests, so it takes under 30 seconds. It refuses every commit if gitleaks isn't installed, and says how to install it.
- **Claude Code, when it finishes a turn (`.claude/hooks/check-on-stop.mjs`):** runs `npm run check:quick` (3 to 4 minutes) and, if it fails, sends the failing checks' output back to the agent to fix. It blocks once per turn, so it can't loop. Its coverage files go to a temporary folder of its own (`COVERAGE_FILE` for pytest-cov, `ACCOUNTABLE_COVERAGE_DIR` for Vitest, read in `frontend/vite.config.ts`), so it can run while a test run the agent started is still going.
- **Claude Code, before each edit (`.claude/hooks/protect-env.mjs`):** blocks any file edit to `.env` or `.env.*` (except `.env.example`), and any shell command that names one of them.

## Subagents

- **reviewer (`.claude/agents/reviewer.md`, Sonnet):** reviews the current branch against `main` (or a commit, range or branch it's given) with `docs/REVIEW.md`, and reports Important findings and at most five nits, each with its pass, `path:line` and a suggested fix. Its tools are Read, Grep, Glob and Bash, and a PreToolUse hook in its file, `.claude/hooks/read-only-bash.mjs`, lets a shell command through only if every part of it is on a list of read-only commands (`git diff`, `log`, `show`, `grep`, `status`, `blame` and the like, listing-only `git branch`, `grep`, `rg`, `cat`, `ls`, `find`, `head`, `tail`, `wc`...). It blocks redirects into files, subshells, background jobs and the flags that make a reading command write or run something (`git --output`, `git -c`, `find -exec` or `-delete`, `rg --pre`, `sort -o`). The hook in an agent's file runs only once the folder is trusted.
- **ui-check (`.claude/agents/ui-check.md`, Sonnet):** with `npm run dev:offline` running, signs in as the test user, then opens every page (or the ones it's given) at 1440 by 900 through the Playwright MCP server, takes a screenshot of each into `.playwright-mcp/` (git-ignored), and checks it against the brand skill and `docs/spec.md`, plus console errors and requests outside localhost. It has only Read, Grep, Glob and the browser tools, doesn't start the app and doesn't change data. Two things enforce that it changes nothing: its file disallows Bash, PowerShell, Edit, Write, MultiEdit, NotebookEdit and Playwright's `browser_run_code_unsafe` and `browser_file_upload`, and a PreToolUse hook in its file, `.claude/hooks/ui-check-guard.mjs`, blocks those same tools again. The hook also checks the `filename` of every browser tool (screenshot, snapshot, evaluate, console and network logs) and blocks any outside `.playwright-mcp/`, because the Playwright MCP server resolves relative names against the project root, where a bare name would be committed or could overwrite code. A screenshot must name its file.
- Claude Code loads new subagents when a session starts, so restart it after adding one.

## CI

- **GitHub Actions (`.github/workflows/ci.yml`):** one job, `check`, runs on every push to any branch. First it installs gitleaks and scans every commit and the working copy, so a leaked secret fails the run straight away. Then it installs Node 26 and the latest uv, and runs `npm run check:quick`: every check except the end-to-end tests, which run only locally, in `npm run check`. The workflow uses no secrets.

## Improve the harness

- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`: record what went wrong on the change in this file, turn mistakes that have happened twice (on this change or an earlier one) into rules or checks, remove anything out of date, then improve `docs/IMPROVE.md` itself. `AGENTS.md` points to it.

## Reset the data

```
npm run seed
```

This empties the database and loads fresh sample data, dated around today, keeping the people who have signed in. It works while `npm run dev` is running; refresh the browser afterwards. On Postgres (Supabase) it refuses unless you add `-- --confirm-postgres`, and names the host it would empty.

## Other commands

- `npm run load:many`: with `npm run dev:offline` running, signs in as the test user and adds 100 organizations, 1,000 contacts and 1,000 deals through the API, to try the tables and search at scale. `npm run seed` takes them away again.
- `npm run api:types`: after changing the backend's API, regenerates the frontend's API types. A backend test fails until you do.
- To use another database, set `DATABASE_URL`, for example `sqlite:///C:/path/to/other.db`.
- Deploying: `render.yaml` is a Render Blueprint for one free web service. Render asks for the three settings when the Blueprint is applied; the file holds none of them.

## Done

- **Phase 1, scaffold**: npm workspace, uv project, the three commands.
- **Phase 2, data and rules**: SQLite tables through an Alembic migration, the business rules in `backend/app/rules.py`, the sample data generator.
- **Phase 3, API**: every endpoint in D3, with friendly validation messages.
- **Phase 4, app shell and brand**: top bar, routes, brand tokens and fonts (all served locally, so the app works offline).
- **Phase 5, tables and forms**: organizations, contacts and deals tables with search, sorting, paging and the contacts status filter, all kept in the URL; add, edit and delete with the confirmation counts.
- **Phase 6, record pages and activities**: organization, contact and deal pages with their timelines; log, edit and delete notes, calls and emails; follow-ups with Done; edit and delete stage-change entries.
- **Phase 7, pipeline board**: six columns with totals, drag and drop by mouse and keyboard, moves shown at once and put back if saving fails, Add deal in each column.
- **Phase 8, dashboard**: summary line, revenue won with its line chart, open pipeline, follow-ups with View all, sales funnel, deals won by month, recent activity.
- **Phase 9, finish**: empty, loading and error states on every page; the 1,000-record script.

Tests: 151 backend, 76 frontend unit and 43 end-to-end. `npm test` passes from a fresh copy of the repo, following only this file.

- **Test runner**: `npm test` now runs every suite even if an earlier one fails, and still fails overall. Fixed the pipeline test "drop higher and lower within a column": holding a card near the bottom of the window makes the page scroll, so the test's drag now follows the target card before dropping.
- **Design check against option B**: compared the dashboard and pipeline with the mockup screenshots in Chrome and fixed what differed: the Pipeline icon in the top bar, round steps on the revenue chart's axis, the deals-won axis, funnel bar widths, the stage table (monospace, unbroken row lines), follow-up spacing, link weight, and the Add deal and Older deals styles.
- **Fits any window size**: every page fills the window's width, and narrower windows rearrange (dashboard to two columns, then one; icon-only top bar; tables and the board scroll inside their own box) instead of scrolling the page sideways. `e2e/layout.spec.ts` checks every page from 1920 down to 768 px and resizing a live page.
- **Docs reorganized for future changes**: the MVP's `intent.md` and `plan.md` moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands today (problem statement included) and is the authority; each change keeps its intent and plan in `docs/changes/<branch name>/`. `AGENTS.md` and `docs/REVIEW.md` updated to match. No code changed.

- **Checks (branch `harness`)**: `npm run check`, `npm run check:quick` and `npm run format`, as in "Check" above. Configs: `eslint.config.js` (recommended TypeScript, React Hooks and jsx-a11y rules, complexity 15), `.prettierrc.json`, `.gitleaks.toml`, `e2e/tsconfig.json`, ruff, ty and coverage in `pyproject.toml`, and Vitest coverage in `frontend/vite.config.ts`. ESLint replaces oxlint, which nothing ran. Fixed what the checks found without weakening a rule:
  - the five functions over complexity 15 were split up, the record pages now share helpers in `RecordLayout.tsx`, and `seed` is four steps
  - dialogs focus their first field through `FormDialog`'s `initialFocus` instead of `autoFocus`
  - a pipeline card can take focus, and Enter opens the deal; Space picks it up (spec R18)
  - new rows' ids come from `db.insert_row`, and the stage types live in `rules.py`
  - unit coverage: backend 91%, frontend 96% of statements and 92% of branches, from 15 new frontend test files (one per page, plus the API, charts, components and forms)

Tests: 151 backend, 241 frontend unit and 43 end-to-end.

- **Dark mode (branch `dark-mode`, `docs/changes/dark-mode/`)**: a "Dark mode" toggle in the top bar on every page (R24). The choice is kept in `localStorage` (decision 11), and an inline script in `frontend/index.html` applies it before the page draws. Every color now lives in `tokens.css` as a token, with a `:root[data-theme="dark"]` block for dark mode; charts, dialogs, menus, toasts and the browser's own controls follow the mode. Light mode is unchanged apart from the toggle: compared pixel by pixel with `main` on 8 pages and a dialog, nothing differs by more than 2/255 in any color channel (the Lost dot and chips, and the checkbox border, by 1 or 2). Differences from the plan:
  - no `--link` token: links were already `--cerulean-text`, not Cerulean, so moving them to Cerulean would have changed light mode. Decision 13 and D4 in the spec are corrected.
  - two tokens the plan didn't list: `--select-arrow` (the drop-down arrow is an SVG image, so its color can't come from `--ink`) and `--float-ring`, a faint edge in dark mode round dialogs, menus, tooltips and a dragged card, which a black shadow can't lift off a black panel. Both are in D4.
  - no `readTheme()` in `theme.ts`: the inline script in `index.html` is what reads the saved choice, so the unit tests run that script itself (`src/test/pageStart.ts`), which also catches the key drifting between it and `theme.ts`. `useTheme()` follows the attribute on `<html>`, so the toggle stays right when storage is blocked.
  - Vitest now returns `.css?raw` imports as text (`css.include` in `vite.config.ts`) so the token test can read the stylesheets; other CSS is still skipped.
  - review fix: `useTheme()` moved from `App` into a small `ThemedToaster` in `App.tsx`, so switching mode re-renders only the toasts, not the whole app.

Tests: 151 backend, 258 frontend unit and 45 end-to-end.

- **Spec split by product area (branch `multi-user`)**: `docs/spec.md` is now a short summary of the product with an index, and the detail moved, word for word, into one file per area in `docs/specs/`: `organizations-and-contacts.md`, `deals.md`, `activities.md`, `tables-and-record-pages.md`, `pipeline.md`, `dashboard.md`, `look.md`, `platform.md`, `data-and-api.md`, `sample-data.md` and `testing.md`. Decision, R and D numbers are unchanged, and the index lists the file holding each. `AGENTS.md` (read `docs/spec.md`, then only the area files a change touches, and keep those up to date in the same change), `docs/REVIEW.md` (the spec passes cover the area files and the index) and the `reviewer` and `ui-check` agents updated to match. No code changed.
- **Spec for the multi-user change (branch `multi-user`)**: the spec now describes the product as it will be once `docs/changes/multi-user/intent.md` is built. No code changed.
  - New area files: `docs/specs/accounts.md` (decision 14, R25 to R28, D13 and D14: users, who added each record, signing in and out, the user menu, checking tokens) and `docs/specs/search.md` (R29, D15).
  - `docs/specs/platform.md`: decision 10 replaced ("today" is the browser's date, sent as `X-Local-Date`), new decision 15 (which database dev and seed use), new commands (`npm run dev:offline`, `npm run build`, `npm start`, `npm run seed -- --confirm-postgres`), R23 allows Render's address, new R30 and D16 (deploying to Render), and the settings, libraries and code layout.
  - `docs/specs/look.md`: the dark mode toggle becomes R24 Theme (Light, Dark or System, in the user menu), and the top bar gains the search box and the user menu.
  - `docs/specs/data-and-api.md`: a `users` table, `created_by` and `updated_by` on every record, `changed_by` on stage changes, `GET /api/me` and `GET /api/search`.
  - `docs/specs/testing.md`: new decision 16 (the tests sign in through a stand-in for Supabase Auth, `e2e/fake-auth.ts`), the under-a-second limit for unit tests, and the new tests.
  - Smaller edits to deals, activities, tables and record pages, dashboard and sample data for who added each record, and `docs/spec.md`'s summary and index.
  - `docs/TECH_STACK.md`: Supabase for the database and sign-in, the three settings, deploying to Render, the new commands, and tests that never reach Supabase.
  - Agreed with the user: three new dependencies, which the plan must make the case for (`@supabase/supabase-js`, `psycopg[binary]`, `pyjwt[crypto]`); the Supabase project must use asymmetric JWT signing keys; search with accented letters on Postgres is checked by hand, because the tests run on SQLite only; light stays the default theme; rows already in a database are credited to "Sample data".
- **Plan for the multi-user change (branch `multi-user`)**: `docs/changes/multi-user/plan.md` lists the files that change, grouped into seven parts (A to G) plus the lead's docs, so that no two parts edit the same file. The work runs in three phases: sign-in and the database, then search, then the user menu. The plan also lists the risks, the unit and end-to-end tests, and the checks by hand. Whether Render's Python runtime has Node 24 or later and uv, and whether its health check passes the host-name check (R23), are checks on the first deploy, with fallbacks (risk 11). No code changed.
- **Multi-user built (branch `multi-user`)**: all three phases of the plan.
  - Phase 1, sign-in and the database: Supabase Auth sign-in (`backend/app/auth.py`, `frontend/src/lib/auth.ts`, the sign-in screen), every API route needing a signed-in user, a `users` table and who added and last changed each record (migration 0002 credits existing rows to "Sample data"), "today" from the browser's `X-Local-Date`, `DATABASE_URL` for SQLite or Supabase's Postgres, FastAPI serving the built frontend, `npm run dev:offline` with the stand-in for Supabase Auth (`e2e/fake-auth.ts`), `scripts/run.mjs`, `.env.example` and `render.yaml`.
  - Phase 2, search: `GET /api/search` and the search box in the top bar, with `/` to reach it and the arrow keys, Enter and Escape in its results.
  - Phase 3, the user menu: initials, name and email, Light, Dark or System (System follows the device as it changes), and Sign out. The dark mode button is gone.
  - Differences from the plan are listed under "As built" at the end of `docs/changes/multi-user/plan.md`.
  - Row-level security: migration 0003 turns it on for every table on Postgres, with no policies, and `test_migrations.py` checks every table the migrations create gets it (D1). Not yet applied to the live database (see "Checks by hand").
  - Fixed after the `ui-check` run: the top bar tightens and narrows the search box to 220 px below 1360 px, shows only icons below 1280 px and hides the wordmark below 1024 px, so nothing overlaps; the search results are right-aligned under the box and never wider than the window; the search box has no spell check. `e2e/layout.spec.ts` checks all three.
  - Fixed after the `reviewer` run: turning off sign-ups in Supabase is now a required step in "Before you start", R25 and D14; a request without a good token is refused before a database connection opens, and tokens naming made-up keys read Supabase's keys again at most every 30 seconds; a bad `X-Local-Date` gets 422 only after the token check, so signed out it's 401; `npm run build` stops with a message when `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` is missing; R27 says signing out ends the user's sessions in every browser.
  - Small points from that run, left as they are: the Deals and Contacts table search placeholders are cut off (as on `main`), the sign-in panel moves up a little when its error appears, the user menu stays open after choosing a theme (so the change shows), and faint seams between table cells in dark mode, which look like sub-pixel rendering.

Tests: 234 backend, 317 frontend unit and 65 end-to-end (including the sign-in setup), all passing in `npm run check`. Unit coverage: backend 92%, frontend 96% of statements and 93% of branches. Every unit test runs in under a second (slowest: 0.38 s backend, 0.82 s frontend).

## Known bugs

- [ ] The deal form's "Organization" field shows "No organization" when editing a deal that has one, so saving the form without touching it removes the deal's organization. Found while checking dark mode; `main` does the same, so dark mode didn't cause it. Probably related to the "Main contact" bug below.

- [ ] In the deal form, choosing an organization with exactly one contact fills that contact in, but the "Main contact" box still shows "No main contact". Saving sends the contact anyway. It was there before the checks were added; a likely cause is the contact's option moving into the "At this organization" group as the list re-renders.

## Review findings (branch `mvp` against `main`, using `docs/REVIEW.md`)

None was Important. All are fixed, each with a test where it can have one, and `npm test` passes.

Bugs:

- [x] A close date or probability typed by hand in the deal form was ignored when it equalled the saved value: the backend guessed "by hand" by comparing with the stored value. Marking a late deal Won and typing its existing close date gave today; moving Proposal (40%) to Negotiation and typing 40 gave 60 (concern 9). *Fixed:* the backend now treats a probability or close date sent with a stage change as set by hand (`deals.py`; the contract is in spec D3), and the deal form sends them only when typed. Tests in `test_deals_api.py` and `DealForm.test.tsx`. The old test `test_r7_unchanged_probability_sent_with_stage_uses_usual` asserted the bug, so it was removed.
- [x] The deal form overwrote the expected close date when the stage was changed to Won or Lost and then back: today stayed in the field and was saved. *Fixed:* until typed by hand, going back to the deal's own stage puts back its saved probability and close date. Test in `DealForm.test.tsx`.
- [x] "Log activity" used the time the page was opened, not the time of saving, so a page left open logged activities at a stale time. *Fixed:* until the user changes it, the time keeps up with the clock and the time of saving is sent. Test in `ActivityTimes.test.tsx`.
- [x] Editing an activity or a stage-change entry rounded its time down to the minute, even when only the wording changed, which could reorder the timeline. *Fixed:* the edit dialogs send the time only when it was changed. Tests in `ActivityTimes.test.tsx`.

Security:

- [x] The backend didn't check the `Host` header, so a page using DNS rebinding could read the local data on port 8000. *Fixed:* `TrustedHostMiddleware` allows only `localhost` and `127.0.0.1` by default; set `ACCOUNTABLE_ALLOWED_HOSTS` when deploying. Tests in `test_security.py`.
- [x] The backend's test dependency was `httpx2`, not `httpx` as the plan says. *Fixed in the plan:* Starlette's test client now warns that `httpx` is deprecated and asks for `httpx2`, so `httpx2` stays and `docs/changes/mvp/plan.md` now names it.

Matches spec and plan:

- [x] This file said the MVP was done while the walkthrough by hand (success criterion 8) was still unticked. *Fixed:* the top of this file now says the walkthrough is still needed.
- [x] A few files weren't in the plan: `backend/app/load_many.py`, `e2e/layout.spec.ts` and some helper components. *Fixed:* `docs/changes/mvp/plan.md` now lists them, with `test_security.py`, `ActivityTimes.test.tsx`, `scale.test.ts` and `layout.spec.ts` in Proof.

Nits:

- [x] The plan lists `StageChip`, `StatusChip` and `LateTag` as separate components; they live together in `components/Chips.tsx`. *Fixed in the plan:* it now says they live together in `Chips.tsx`.
- [x] An unknown `?sort=` value in a table's address was passed to the table unchecked. *Fixed:* only a sortable column's name is used; anything else falls back to the default sort. Test in `DataTable.test.tsx`.

### Second review

None was Important, and there were no bugs or nits (style was skipped). Both are fixed, and `npm test` passes.

Security:

- [x] The allowed host names included `testserver`, the name FastAPI's test client uses, so a test-only name was allowed in normal use. A single-word name like that can sometimes be answered by another machine on the local network, a small gap in the DNS rebinding protection. It also contradicted the plan and this file, which say the defaults are `localhost` and `127.0.0.1` (`backend/app/config.py`). *Fixed:* the defaults are now just `localhost` and `127.0.0.1`, and the backend tests' clients use `http://localhost`. Test in `test_security.py` that `testserver` is refused.

Matches spec and plan:

- [x] The spec disagreed with itself about the close date on Won or Lost. D3 and `rules.apply_stage_change` keep a close date sent with the move, but R7 said the close date always becomes today, and concern 9 covered only the probability. *Fixed in the spec:* R7 and concern 9 now say a close date typed in the same save as a move to Won or Lost is kept.

### Third review

None was Important.

Matches spec and plan:

- [x] "Before you start" asked for Node.js 20 or later, but `concurrently` (used by `npm run dev` and `npm test`) needs Node 22 or later, and `docs/TECH_STACK.md` says 24 or later. *Fixed:* this file now asks for Node.js 24 or later.

## Review findings (branch `dark-mode` against `main`, using `docs/REVIEW.md`)

None was Important, and there were no bugs or security findings (style was skipped).

Nits:

- [x] Bugs: the Lost stage's `onColor` was `--on-bright` (Midnight), which is about 2.2:1 on the dark `--lost` fill (`frontend/src/lib/stages.ts`). Nothing writes text on the Lost fill today (the stage bar shows open stages only), so nobody saw it. The token test checked text against the panel and page, not against the fills it sits on. *Fixed on `subagents`:* a new `--on-lost` token, Midnight in light mode and white in dark mode, and a test in `tokens.test.ts` that text on the Lost fill passes 4.5:1 in both modes.
- [x] Described by spec.md: `docs/spec.md` D4 didn't list `--status-lead`, `--status-qualified`, `--status-customer` or `--ink-line`, and its Testing section didn't name the "colors only in `tokens.css`" unit test. *Fixed on `subagents`:* D4 lists them (and says `--ink-faint` is unused), and D12 names the test.
- [x] Bugs: switching mode re-rendered the whole app, because `useTheme()` was in `App`. *Fixed:* it's in a small `ThemedToaster` in `App.tsx`.

What else went wrong on this change (for `docs/IMPROVE.md`):

- Prettier flagged every file on a Windows checkout with `core.autocrlf=true`. *Fixed by a tool:* `.gitattributes` checks out text files with LF.
- ESLint and tsc caught an unused variable in `tokens.test.ts` while its tests were being written first. Fixed straight away.
- The plan's checks by hand included the browser's own date picker pop-up, which the agent can't screenshot. The person checked it.

## First run of the subagents (branch `subagents`)

`ui-check` looked at the dashboard and pipeline in light and dark mode, and `reviewer` reviewed commit `3c4e2d4` ("Deploy: harness improved"). Neither found anything broken.

ui-check:

- [x] The Open pipeline table's column headings on the dashboard were JetBrains Mono, because `.stage-table` set Mono for the whole table. *Fixed:* the table is Instrument Sans and only its number cells are Mono (`.mono`). D4 now says column headings stay Instrument Sans.
- [x] Close dates on Won and Lost cards were Instrument Sans. *Fixed:* they're Mono, like open cards (`DealCard.tsx`). Test in `DealCard.test.tsx`.
- [x] The Sales funnel and Deals won panels had a large empty space at the bottom, because Recent activity sets the bottom row's height. *Fixed:* both charts are 300 px tall instead of 230 px (D7).
- [x] Short dates leave out the year in the current year and show it otherwise. That was already the behavior, but the spec didn't say so. *Fixed in the spec:* D4 says so.

reviewer (Important):

- [x] Matches spec.md and plan.md: the dark-mode spec drift above (missing D4 tokens and test) broke the rule the same commit added to AGENTS.md. *Fixed* as above.

reviewer (nits):

- [x] Follows STANDARDS.md: the dark-mode findings weren't labeled by pass. *Fixed:* each one has its pass.
- [x] `docs/IMPROVE.md` mentioned "the session logs" without saying where they are. *Fixed:* it names the folder and the `grep` that finds the Stop hook's failures.
- [x] AGENTS.md called docs drift "the most repeated review finding", which `docs/STATUS.md` supports only loosely. *Fixed:* it now says docs drift has come up in every review so far.

## Review findings (branch `multi-user` against `main`, using `docs/REVIEW.md`)

One Important finding and four nits (style was skipped). All are fixed, and `npm run check` passes.

Important:

- [x] Security, described by the spec: the backend accepts every account in the Supabase project, so it relies on sign-ups being off, but only the course instructions said to turn them off. STATUS.md's "Before you start", R25 and D14 said only "there's no sign-up page", which is true of the UI alone. The publishable key is in the page, so with sign-ups on, anyone could make an account through Supabase's API and get full access. *Fixed in the docs:* turning sign-ups off is a required step in "Before you start", R25 and D14.

Nits:

- [x] Security, bugs: a request without a good token opened a database connection before it was refused, so a database outage gave signed-out requests 500 rather than 401, and a flood of bad tokens used pooled connections. *Fixed:* `signed_in_user` checks the token with no database, and `current_user` builds on it. Tests in `test_auth.py`. The reviewer also said a token naming a made-up key made the backend read Supabase's keys every time. That was wrong: PyJWT 2.15 already waits 30 seconds between such reads. The setting is now explicit, tested, and in D14.
- [x] Described by the spec: signing out ends every session of that user, but R27 said only that it "ends the session". The plan's "As built" recorded it; the spec didn't. *Fixed in the spec:* R27.
- [x] Bugs: a bad `X-Local-Date` got 422 before the token check, so a signed-out request could get 422 rather than 401 (R27). *Fixed:* the middleware marks the date and `local_date_is_valid` refuses it after the token check. Test in `test_local_date.py`.
- [x] Bugs: `npm run build` without `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` built a page that showed nothing. *Fixed:* `vite.config.ts` stops the build with a message naming what's missing.

What else went wrong on this change (for `docs/IMPROVE.md`):

- The Stop hook failed twice because a test run was still going: the agent started `npm run check` in the background and ended its turn, and the hook's `check:quick` then wrote the same coverage files (Vitest's coverage folder lock, then pytest-cov's `.coverage`). *Fixed by a tool:* the hook writes its coverage files to a temporary folder of its own. Checked by running the hook alongside a backend and a frontend test run: all three passed.
- The Stop hook caught four files Prettier hadn't formatted (`SearchBox.tsx`, its test, `global.css`, `search.css`). Fixed straight away.
- The `ui-check` agent found two layout bugs in the top bar and the search results, and a check of the live Supabase database found row-level security off on every table. Both are fixed (see Done).
- Python's `write_text` on Windows wrote CRLF line endings into two backend files while fixing the review. Caught in the diff and put back to LF.
- The hook that guards `.env` blocked a shell command whose text named `.env` (an error message in `vite.config.ts`). AGENTS.md already says to use the file tools for that.
- The person added `region: frankfurt` to `render.yaml` and chose not to add it to D16 in `docs/specs/platform.md`, so D16 doesn't mention the region.

## Checks by hand

The walkthrough in `docs/changes/mvp/plan.md` (Proof, "Checks by hand"). Ticked items were checked while building, as noted. The rest are for a person to do in Chrome.

- [x] `npm run dev` serves the app and its API, and `npm run seed` brings back the sample data (checked by running them; `reset.spec.ts` covers seeding too)
- [x] Data survives a restart of `npm run dev` (checked on a scratch database; `test_persistence.py` covers it too)
- [x] With 1,000 records loaded (`npm run load:many`), searching, sorting and paging each take well under a second
- [x] The dashboard, pipeline, tables and record pages compared with option B in screenshots
- [x] The browser console stays empty: every end-to-end test fails on a console error
- [x] Nothing is loaded from the internet: every end-to-end test fails on a request outside localhost
- [ ] The browser opens on the dashboard when `npm run dev` starts
- [ ] Use every section and action the way a salesperson would: tables, the status filter, follow-ups, dragging cards, winning and losing deals
- [ ] Turn off the network and use the app

### Dark mode

From Proof in `docs/changes/dark-mode/plan.md`, checked in Chrome at 1440 by 900 on the sample data while building.

- [x] Light mode, side by side with `main` at the same window size: the dashboard, pipeline, the three tables, the three record pages and the New deal dialog match pixel for pixel apart from the toggle, to within 2/255 (see Done). A toast wasn't compared pixel for pixel; its light look isn't touched by this change.
- [x] Dark mode: every screen in phase 4 is readable, with no white patches, no Midnight text on black, and visible focus rings: dashboard (charts, tooltips, follow-ups dialog), pipeline (dragging, late cards, Won and Lost), the three tables (search, status filter, actions menu, empty search), the three record pages (timeline, Log activity, date and time fields), the deal form, a delete dialog, a toast, and the loading and error states
- [x] Charts in dark mode: axis text, grid lines, tooltips, the revenue line's dots and the funnel's join shapes are all visible
- [x] Reloading a page in dark mode shows no flash of light mode (checked with the app's script held back for 2 seconds: the page stays `#04232E`)
- [x] The browser's own date picker pop-up in dark mode (checked by hand by the user; the pop-up can't be screenshotted)
- [x] The screenshots: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` in `docs/changes/dark-mode/`

### Multi-user

From Proof in `docs/changes/multi-user/plan.md`. Most of these need a real Supabase project or Render, so they're for a person to do.

- [ ] `npm run check` passes with the real settings in `.env`, and again with no `.env` (checked so far with no `.env` only)
- [ ] `npm run dev` against Supabase: migrations ran, the sample data loaded, signing in works with a real person, a wrong password is refused, and `npm run seed` refuses without `--confirm-postgres` (the refusal is checked on a made-up Postgres URL, and `test_seed.py` covers it)
- [ ] On Supabase, search for "zoë" finds a record named "ZOË"
- [ ] A second person signs in from another browser, sees the same data, and their name shows on what they add
- [x] `npm run build` with a dummy extra `SUPABASE_` setting, then search `frontend/dist`: only the URL and the publishable key are there (checked while building: the dummy secret wasn't in the bundle)
- [ ] `npm run build` and `npm start`, signed in against Supabase: every page, a refresh on a record's URL, and `/` answering
- [ ] Deploy to Render: the build finds Node and uv, the health check passes the host check, signing in works at the onrender.com address, and the first request after it sleeps still works
- [x] The `ui-check` agent, signed in through `npm run dev:offline`, on every page in light and dark, plus the sign-in screen, the search panel and the user menu. It found two layout bugs, both fixed (see Done): the search box covered the section tabs between 1024 and about 1300 px, and the search results ran off the window below about 1150 px. Everything else was on-brand and matched the spec.
- [x] `npm run load:many` signs in at the stand-in and adds records (checked on a scratch database)
- [ ] Row-level security on the live Supabase database. Checked through the Supabase MCP server on 7 December: the 7 tables had it off, though the Data API's roles (`anon`, `authenticated`) had no privileges on any of them, so nothing was reachable with the publishable key. Migration 0003 turns it on; the MCP server is read-only, so it couldn't apply it. It runs by itself the next time the backend starts against Supabase (`npm run dev` or the Render deploy). Then check: the table list in the dashboard (or the MCP server's `list_tables`) shows row-level security on for all 7, and `alembic_version` reads `0003`.
- [ ] Leaked password protection in Supabase Auth, the one warning from the security advisors: turn it on in the dashboard under Authentication (it refuses passwords found in known breaches, through HaveIBeenPwned). Supabase offers it on paid plans only, and the MCP server can't change Auth settings.

## Notes

- The Won and Lost deals in the sample data are spread over the past 12 months (D10), so the dashboard's comparison with the 12 months before shows a large rise. That is correct for the data, not a bug.
- The stage colors from the brand fail a strict check for telling colors apart (Coral and Marigold are close, Sea Mist is very light). Every chart labels each stage by name, so no stage is shown by color alone.
