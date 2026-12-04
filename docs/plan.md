# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, to meet the success criteria in `docs/intent.md`. Requirement numbers (R1, D2, ...) refer to the spec. The repo has no app code yet, so almost every file below is new.

## Files that change

### Changed

| File | Change |
|---|---|
| `.gitignore` | Add `data/` (the local database folder) |
| `docs/STATUS.md` | Prerequisites, how to install once, how to run, test and reset, and what's done (updated at the end of each phase) |

`README.md` stays as it is (TECH_STACK.md says so).

### New at the repo root

| File | Purpose |
|---|---|
| `package.json` | npm workspace (`frontend`), the scripts `dev`, `test` (with `test:backend`, `test:frontend` and `test:e2e`) and `seed`, plus `api:types` for regenerating the frontend's API types and `load:many` for the 1,000-record check (risk 8), and dev dependencies `concurrently` and `@playwright/test` |
| `package-lock.json` | Locked npm versions |
| `pyproject.toml`, `uv.lock` | Python 3.12 project: FastAPI, uvicorn, SQLAlchemy, Alembic, Pydantic; dev: pytest, httpx2 (the HTTP client FastAPI's test client now asks for, in place of httpx). Pytest settings with `pythonpath = ["."]`, so tests can import `backend.app` |
| `alembic.ini` | Alembic settings, pointing at `backend/migrations/`. The database URL comes from the app's config, not this file |

### Backend (`backend/`)

| File | Purpose |
|---|---|
| `backend/__init__.py`, `backend/app/__init__.py` | Package markers |
| `backend/app/main.py` | FastAPI app. On startup, creates the engine, brings the database up to date with Alembic and loads the sample data if the database is empty. Mounts the routers. Run as `python -m backend.app.main`, it prints the OpenAPI description (used by `npm run api:types`) |
| `backend/app/config.py` | Database URL from `ACCOUNTABLE_DATABASE_URL` (default `sqlite:///data/accountable.db`), and the host names the backend answers to from `ACCOUNTABLE_ALLOWED_HOSTS` (default `localhost` and `127.0.0.1`), checked on every request so DNS rebinding can't read the data |
| `backend/app/clock.py` | `today()` and `now()` in one place, so tests can fix the date |
| `backend/app/db.py` | SQLAlchemy Core tables, constraints and indexes (D2). The UTC date-time column type. Creating the engine from the URL, with `PRAGMA foreign_keys = ON` for SQLite only. `get_conn`, the FastAPI dependency that gives each request a connection inside a transaction |
| `backend/app/schemas.py` | Pydantic models for requests and responses, with the validation in R1 to R4 |
| `backend/app/rules.py` | The business rules, with no web code (R5a to R12): probability on a stage change, close date on Won or Lost, furthest stage, late deals, follow-up groups, position renumbering, funnel figures |
| `backend/app/timeline.py` | Building the deal, contact and organization timelines (R12), shared by three routers |
| `backend/app/seed.py` | Sample data generator (D10), with a fixed random seed and dates relative to today. `python -m backend.app.seed` brings the database up to date, then empties every table except Alembic's version table and refills it |
| `backend/migrations/env.py`, `backend/migrations/script.py.mako` | Alembic environment: reads the database URL from `config.py`, uses the table definitions in `db.py`, batch mode on for SQLite |
| `backend/migrations/versions/0001_initial.py` | The first migration: every table, constraint and index in D2 |
| `backend/app/load_many.py` | `npm run load:many`: adds 100 organizations, 1,000 contacts and 1,000 deals through the running API, for the 1,000-record check by hand (risk 8) |
| `backend/app/routers/meta.py` | `GET /api/meta` |
| `backend/app/routers/organizations.py` | Organization endpoints (D3). Each router holds its own SQLAlchemy Core statements, including delete-impact counts. Handlers are plain `def` |
| `backend/app/routers/contacts.py` | Contact endpoints |
| `backend/app/routers/deals.py` | Deal endpoints, including `move` |
| `backend/app/routers/activities.py` | Activity endpoints |
| `backend/app/routers/stage_changes.py` | Edit and delete stage-change entries |
| `backend/app/routers/dashboard.py` | `GET /api/dashboard`, with its queries |

### Backend tests (`backend/tests/`)

`conftest.py` provides a fresh temporary database and an API test client for each test, with a fixed "today". Then `test_rules.py`, `test_seed.py`, `test_organizations_api.py`, `test_contacts_api.py`, `test_deals_api.py`, `test_activities_api.py`, `test_stage_changes_api.py`, `test_timelines.py`, `test_dashboard.py`, `test_persistence.py`, `test_migrations.py`, `test_openapi.py` and `test_security.py`. See Proof for what each one checks.

### Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `frontend/package.json` | React, Vite, TypeScript and the libraries in D1; Vitest, Testing Library and `openapi-typescript` |
| `frontend/vite.config.ts` | `/api` proxy to the backend (the port can be changed with an environment variable, so tests can use their own), opens the browser on `npm run dev`, Vitest settings |
| `frontend/tsconfig.json`, `frontend/index.html` | TypeScript settings and the page shell |
| `frontend/src/main.tsx`, `frontend/src/App.tsx` | Fonts, query client, toasts, router, top bar and routes |
| `frontend/src/styles/tokens.css`, `frontend/src/styles/global.css` | Brand tokens and base styles (D4) |
| `frontend/src/api/openapi.json`, `frontend/src/api/schema.d.ts` | Generated by `npm run api:types` from the backend, and committed. Never edited by hand |
| `frontend/src/api/client.ts`, `frontend/src/api/hooks.ts`, `frontend/src/api/types.ts` | Fetch wrapper, TanStack Query hooks for every endpoint, and short names for the types in `schema.d.ts` |
| `frontend/src/lib/format.ts` | Money (full and short), dates, "3 h ago", due labels |
| `frontend/src/lib/stages.ts` | Stage order, labels, colors and usual probabilities |
| `frontend/src/lib/pipeline.ts` | Grouping deals into columns, the 90-day filter, column and board totals, optimistic moves |
| `frontend/src/lib/schemas.ts` | Zod form schemas, matching the backend's validation |
| `frontend/src/components/` | `TopBar`, `PageHeader`, `Panel`, `DataTable` (search, sort and paging, all kept in the URL), `ConfirmDelete`, `ConfirmEntryDelete` (for timeline entries), `FormDialog`, `Chips` (`StageChip`, `StatusChip`, `LateTag` and `StageDot`, kept together in one file), `StageRibbon`, `Timeline`, `ActivityComposer`, `ActivityIcon`, `DoneCheckbox`, `StageChangeDialog`, `NewDeal` (the top bar's New deal button and the columns' Add deal), `RecordLayout` (the two-column record page), `RowActions` (the Edit and Delete menu on each row) and `States` (loading, empty and error states) |
| `frontend/src/forms/` | `OrganizationForm` (with industry suggestions), `ContactForm`, `DealForm` (with the main-contact picker), `ActivityForm`, and `serverErrors` (shows the backend's 422 errors under their fields) |
| `frontend/src/charts/` | `RevenueLine`, `DealsWonBars`, `Funnel` (Recharts, D7), with `Measured` (draws a chart only once it has a width, risk 6), `months` and `scale` (axis steps) |
| `frontend/src/pipeline/` | `Board`, `Column`, `DealCard` (dnd-kit, D8) |
| `frontend/src/routes/` | `Dashboard`, `Pipeline`, `Deals`, `DealPage`, `Contacts`, `ContactPage`, `Organizations`, `OrganizationPage`, `NotFound` |
| `frontend/src/test/` | Test helpers: rendering with a query client and router, and record factories |
| `*.test.ts(x)` beside the files they test | Vitest unit tests (see Proof) |

### End-to-end tests (`e2e/`)

| File | Purpose |
|---|---|
| `e2e/playwright.config.ts` | Chrome (`channel: "chrome"`), one worker, 1440 x 900. Starts its own backend (port 8100) and frontend (port 5174) with `ACCOUNTABLE_DATABASE_URL` pointing at a temporary database, so tests never touch your data and can run while `npm run dev` is running |
| `e2e/fixtures.ts` | Fails a test if the browser console shows an error or the page asks for anything outside localhost. Resets the database before each test file by running the seed command |
| `e2e/*.spec.ts` | One file for each area (see Proof) |

## Order of work

Each phase ends with `npm test` passing and a commit. Tests are written in the same phase as the code they check, not saved for the end.

### Phase 1: Scaffold

- Root `package.json` with the workspace and the scripts. Set up `pyproject.toml` with `uv add`, including the pytest settings, create the Vite React TypeScript app in `frontend/`, and add the Playwright config.
- `config.py` and `db.py` with the engine created at startup and the `get_conn` dependency, so every later endpoint is built the same way.
- A placeholder `/api/meta` endpoint and a placeholder page that calls it.
- *Done when:* `npm install` then `npm run dev` opens the browser on a page that shows data from the backend. `npm test` runs pytest, Vitest and one Playwright test, all passing, on Windows, and the scripts don't use anything that only works on Windows. A test made to fail on purpose in each suite makes `npm test` exit with an error (those tests are then removed).

### Phase 2: Data and rules (backend)

- `clock.py`, the tables in `db.py` (D2: foreign keys, checks, `Date` columns, UTC date-times and money in cents), Alembic with the first migration, `rules.py` and `seed.py`.
- Startup runs the migrations, then loads the sample data when the database is empty.
- `npm run seed` empties and refills the tables inside the existing file, without deleting the file (see Risk 3).
- *Done when:* migrations build an empty database that matches the tables in `db.py`, the unit tests for every rule pass, the sample data matches D10 (counts, stages, late deals, follow-ups), and running the seed twice gives the same records apart from the dates.

### Phase 3: API (backend)

- `schemas.py`, `timeline.py` and all the routers in D3. Values go in and out of the API as whole dollars and are stored as cents. Times go in and out with a UTC offset.
- The stage rules in R7 are applied in one function, used by create, edit and move.
- Delete-impact counts, timelines and dashboard figures.
- `npm run api:types` generates `openapi.json` and `schema.d.ts` for the frontend.
- *Done when:* the API tests pass for every endpoint, including validation errors, each delete rule, moves within and between columns, timelines and dashboard figures for a known set of data. The saved OpenAPI description matches the backend.

### Phase 4: App shell and brand (frontend)

- Fonts from `@fontsource`, `tokens.css`, the top bar from option B, the routes with placeholder pages, the API client and hooks, and `format.ts`, `stages.ts`.
- The shared pieces: `FormDialog`, `ConfirmDelete`, toasts.
- *Done when:* every section opens from the top bar and survives a refresh, the page makes no requests outside localhost, and the format unit tests pass.

### Phase 5: Tables and forms

- `DataTable`, then the Organizations, Contacts (with the status filter) and Deals tables.
- Clicking a row opens the record, and each row has an actions menu with Edit and Delete.
- The add and edit forms, with validation shown under each field. The organization form suggests industries already used. The deal form's main-contact picker lists the chosen organization's contacts first.
- Delete confirmations that use real counts.
- *Done when:* end-to-end tests show adding, searching, sorting, paging, editing and deleting in all three tables, the status filter, a late deal standing out, and changes surviving a refresh.

### Phase 6: Record pages and activities

- Organization, contact and deal pages with their linked records, Edit and Delete buttons, and, on deals, the stage, probability, expected revenue and late warning.
- `Timeline`, the activity composer, editing and deleting activities and stage-change entries, and the Done checkbox.
- *Done when:* end-to-end tests show linked records on each page, logging activities and follow-ups, timelines newest first, a deal's activities on its main contact's timeline, and the organization's combined timeline.

### Phase 7: Pipeline board

- The summary panel with the bar split by stage, six columns, cards, and Won and Lost limited to 90 days.
- dnd-kit with mouse and keyboard, and placing a card anywhere in a column.
- Moves shown on screen at once, put back if saving fails.
- "Add deal" in each column.
- *Done when:* end-to-end tests show dragging between and within columns (staying put after a refresh), totals changing straight away, the new probability and close date showing in the Deals table, a deal added into a column, and late cards standing out.

### Phase 8: Dashboard

- The heading and summary line, the revenue panel with its line chart, the open pipeline panel, follow-ups with Done and "View all", the funnel, deals-won bars and recent activity, laid out as in D7.
- *Done when:* end-to-end tests show the figures match the API's data, winning a deal changes them, and a new follow-up appears and goes away once marked done.

### Phase 9: Finish and walk through

- Empty states, loading states and error toasts on every page.
- Run all of `npm test` from a fresh clone, following only `docs/STATUS.md`.
- Walk through the whole app by hand in Chrome (success criterion 8, see the checklist under Proof). Check every screen against option B, by eye.
- Update `docs/STATUS.md`.
- *Done when:* every success criterion in intent.md has a passing test or a ticked walkthrough step.

## Risks

1. **Drag-and-drop tests can fail at random.** dnd-kit reacts to real pointer movement, and Playwright's quick `dragTo` often doesn't trigger it. *Response:* move the mouse in small steps, and wait for the move request to finish before checking anything. Cover keyboard moves too, which are steadier. Check where a card ends up after a refresh, not just on screen.
2. **Off-by-one dates.** In JavaScript, `new Date("2026-12-03")` means midnight UTC, which is the day before in time zones behind UTC. That would make deals and follow-ups late a day early or late. The backend's "today" and the browser's could also differ. *Response:* the backend decides lateness and follow-up groups and sends them to the browser (`is_late`, overdue and coming up). The frontend reads plain dates with date-fns `parseISO` and never `new Date(string)`. Date-times are stored and sent in UTC (D2) and shown in local time, so they can't be misread when the app later runs on a server in another time zone. Unit tests cover the edges of each date range with a fixed today.
3. **Windows won't delete a file that's open.** The spec says the seed command deletes the database, but on Windows that fails while `npm run dev` holds the file open. *Response:* the seed command empties and refills the tables in one transaction instead, leaving Alembic's version table alone. The spec now says this (R21).
4. **The board's live totals and the backend's figures could disagree.** The board works out totals in the browser while a card is moving, and the backend works them out for the dashboard. *Response:* a single small function in `lib/pipeline.ts`, with unit tests using the same numbers as a backend test. The board loads fresh data after every save.
5. **Sample data dates move every day.** Data relative to today means fixed counts in tests can break at the start of a month or a year. *Response:* end-to-end tests read the expected figures from the API, or check relative changes ("goes up by the deal's value"), instead of fixed numbers. Unit tests for the seed fix today's date.
6. **Library warnings counted as console errors.** Recharts logs errors when a chart is drawn before it has a width, and React logs errors in development mode. Any of these would fail the "no console errors" rule. *Response:* the console guard runs from Phase 4 onwards, so problems show up as soon as they're added. Charts get a fixed height and only draw once they have a width.
7. **Nothing proves the app works offline.** It's easy to load something from the internet without noticing. *Response:* the end-to-end fixture fails any request outside localhost, so every test also proves the app needs no internet.
8. **Speed with 1,000 records isn't covered by the sample data**, which has about 40 deals. *Response:* a pytest test that creates 1,000 deals checks the list endpoint's response time. The Phase 9 walkthrough loads 1,000 records with a small script, through the API, to try searching, sorting and paging by hand.
9. **Restarting the app is hard to test end to end.** *Response:* `test_persistence.py` writes data, opens a new app on the same database file and reads it back. The walkthrough restarts `npm run dev` by hand.
10. **Spec concerns decided by default.** Concerns 1, 3, 5, 8, 9 and 10 are built as the spec assumes. If any is overruled later, the matching rules, tests and forms change with it. Each is kept to one place in the code, mainly in `rules.py`.
11. **Setup on a new machine.** Node, uv, Python 3.12 and Google Chrome all have to be there before anything runs. *Response:* `docs/STATUS.md` lists them first, and Phase 9 checks the steps on a clean clone.
12. **SQLite limits on changing tables.** SQLite can't change or drop columns the way Postgres can, so a later migration could fail on SQLite while working on Postgres. *Response:* Alembic's batch mode is on for SQLite from the first migration, and `test_migrations.py` runs every migration on an empty SQLite database.
13. **Generated API types going stale.** If someone changes the backend and forgets `npm run api:types`, the frontend's types quietly go wrong. *Response:* `test_openapi.py` fails when the saved description doesn't match the backend, and the failure message names the command to run.

## Proof

`npm test` runs all three test suites and fails if any test fails. Each test names the requirement it checks.

### Backend unit tests (pytest)

| File | Checks |
|---|---|
| `test_rules.py` | Usual probability on a stage change, and a hand-set probability kept when it changes in the same save (R6, R7, concern 9). Close date set to today on Won or Lost, and left alone on a move back to an open stage. Furthest stage never going backwards (R5a). Late only for open deals with a past close date, and never without a date (R8). Overdue and coming-up groups at the edges: yesterday, today, day 7, day 8, done (R10). Position renumbering for moves to the top, middle and bottom, within a column and between columns. Funnel figures for a known set of deals, including lost ones (concern 3) |
| `test_seed.py` | About 15 organizations, 50 contacts, 40 deals and 120 activities. Every stage and status present. 4 late deals. Overdue and coming-up follow-ups. Each deal's furthest stage matching its history. Values within $5,000 to $150,000. `.example` websites only. The same output twice |
| `test_organizations_api.py` | Create, read, list (with counts and open value), update and delete. Required name of at most 200 characters, and a valid website (R1). Deleting keeps contacts and deals, with no organization (R11). Delete-impact counts |
| `test_contacts_api.py` | The same set for contacts. Default status lead. Email format (R2). Deleting removes the contact's activities and keeps their deals, with no main contact. Delete-impact counts |
| `test_deals_api.py` | The same set for deals, with `expected_revenue` and `is_late` in the list. Required fields, value of 0 or more, probability from 0 to 100 (R3). Close date required for Won and Lost (concern 5). A stage-change entry written on create ("Created at New") and on every stage change ("Moved from Proposal to Negotiation") (R5). A deal whose stage changes through an edit goes to the top of its new column (R7). A new deal at the top of its column. Move: index and stage saved, positions renumbered, R7 applied. Deleting removes the deal's activities and stage changes |
| `test_activities_api.py` | Create on a contact or on a deal, with exactly one allowed. Type and description required (R4). Edit, including marking done. Delete |
| `test_stage_changes_api.py` | Wording and time can be edited, but the stages can't. Deleting an entry leaves the deal's stage, probability, close date and funnel figures unchanged (concern 4) |
| `test_timelines.py` | Deal, contact and organization timelines, newest first. A deal's activities and stage changes on its main contact's timeline, moving when the main contact changes. The organization timeline has no duplicates (R12) |
| `test_dashboard.py` | For a known set of data: open pipeline, expected revenue, revenue won and win rate over 12 months, the 12 monthly values ending this month, the funnel, pipeline by stage, follow-up order, and the 6 most recent entries (R19). Figures change after a deal is won and after a follow-up is added or marked done |
| `test_persistence.py` | Data written by one app is read back by a new app on the same file. Times read back in UTC and money in whole dollars, as they went in. Startup loads the sample data only into an empty database. The seed command empties and refills a database that already has data. Listing 1,000 deals stays quick |
| `test_migrations.py` | Running every migration on an empty SQLite database gives exactly the tables, columns, constraints and indexes defined in `db.py` (R20, D1) |
| `test_openapi.py` | The saved `frontend/src/api/openapi.json` matches the backend's current OpenAPI description; if not, the message says to run `npm run api:types` (D3) |
| `test_security.py` | Requests for any host name but the allowed ones are refused (DNS rebinding), and the allowed names can be set for a deployment |

### Frontend unit tests (Vitest)

| File | Checks |
|---|---|
| `lib/format.test.ts` | `$48,000`, `$48k`, `$1.2M`. Dates in this year and the next. "3 h ago", "Yesterday". Due labels ("9 days overdue", "Due today", "Due tomorrow", "Due Mon 7 Dec") |
| `lib/pipeline.test.ts` | Grouping deals into columns in position order. The 90-day filter on Won and Lost. Column and board totals and expected revenue, matching the backend's numbers. An optimistic move, and putting it back when saving fails |
| `lib/schemas.test.ts` | Each form's rules: required fields, email and website formats, value and probability ranges, close date required for Won and Lost |
| `forms/OrganizationForm.test.tsx` | Industry suggestions come from the industries already used (R1) |
| `forms/DealForm.test.tsx` | The main-contact picker lists the chosen organization's contacts first (R3). Opened from a pipeline column, the stage is filled in. The probability fills with the stage's usual probability until it's changed by hand. Changing the stage and changing it back puts back the saved probability and close date. An edit sends the probability and close date only when typed by hand (concern 9) |
| `components/DataTable.test.tsx` | Search ignores case, sorting by heading in both directions, 25 rows a page and the row count, and the state kept in the URL, with an unknown sort in the URL falling back to the default |
| `charts/scale.test.ts` | Round steps for chart axes |
| `components/ConfirmDelete.test.tsx` | The exact wording for an organization, a contact and a deal, with the counts (R11, D5) |
| `components/ActivityTimes.test.tsx` | A logged activity takes the time it's saved, not the time the page opened. Editing only the wording of an activity or stage-change entry keeps its exact time (R4, R17) |
| `components/Timeline.test.tsx` | Newest first, date headings, the record name shown for entries from another record, Done only on follow-ups, a smaller edit dialog for stage changes |
| `pipeline/DealCard.test.tsx` | Late tag, ring and dark Raspberry date only on late open deals. Compact cards for Won and Lost |
| `routes/Dashboard.test.tsx` | The summary line's wording, including when no deals are late. The follow-up groups and "View all" count, from a sample dashboard response |

### End-to-end tests (Playwright, Chrome)

Every test fails if the console shows an error or the page loads anything from outside localhost.

| File | Success criterion | Checks |
|---|---|---|
| `startup.spec.ts` | 1 | The app opens on the dashboard with sample data. Every section in the top bar shows sample data. A refresh and the back button keep you on the same page (R13) |
| `organizations.spec.ts` | 2, 3 | Add, search, sort, page, edit and delete, with the confirmation's counts. Changes still there after a refresh. The organization page shows its contacts, deals and combined timeline |
| `contacts.spec.ts` | 2, 3 | The same for contacts, including adding a lead and a customer. The status filter and its counts, combined with search (R15). The contact page shows their organization and deals |
| `deals.spec.ts` | 2, 3, 4 | The same for deals. A late deal stands out in the table. The deal page shows the stage, probability, expected revenue and late warning, and its Edit and Delete work (R16). Changing the stage in the form updates the probability and, for Won, the close date |
| `reset.spec.ts` | 2 | Delete records, run `npm run seed` against the test database, refresh, and the sample data is back |
| `pipeline.spec.ts` | 4 | Drag to another column: the stage, probability and, for Won, close date change, and the Deals table shows them. Drop higher and lower within a column and between cards, then refresh, and the order is kept. Column and board totals change before the save finishes. Add a deal from a column, and it starts at that stage at the top. Late cards stand out. A keyboard move works. When the server fails the save, the card goes back and a message explains why (R18). Clicking a card opens the deal |
| `activities.spec.ts` | 5 | Log a note, call and email on a contact and on a deal. They appear newest first. A deal's entries appear on its main contact's timeline. A stage change appears by itself. Edit and delete an activity and a stage-change entry. The Done checkbox on a follow-up in a timeline (R17) |
| `layout.spec.ts` | 7 | Every page fills the window from 1920 down to 768 px wide and rearranges instead of scrolling sideways, including while a live page is resized (D5) |
| `dashboard.spec.ts` | 5, 6, 7 | The figures match `GET /api/dashboard` and the deals list. Winning a deal raises revenue won and deals won. A new follow-up appears as coming up and goes away when marked done. The line chart, bar chart, funnel and bar split by stage are all there |

### Checks by hand (success criteria 7 and 8)

Done in Chrome at Phase 9, following `docs/STATUS.md` from a fresh clone:

- [ ] `npm install`, then `npm run dev`. The browser opens on the dashboard.
- [ ] Each screen matches option B and the brand: fonts, colors, white rounded panels with no outlines, money with its currency, plain wording.
- [ ] Every section and every action in intent.md, used the way a salesperson would: add, find, sort, edit and delete in each table, the status filter, logging and completing follow-ups, dragging cards, winning and losing deals.
- [ ] The browser console stays empty throughout.
- [ ] Load 1,000 records with the script. Searching, sorting and paging stay quick.
- [ ] Stop and restart `npm run dev`. Every change is still there.
- [ ] Turn off the network. The app still works.
- [ ] `npm run seed` brings back the sample data.

### Requirements coverage

Every requirement in the spec, the phase that builds it, and the tests that prove it. "By hand" means a step in the checklist above.

| Requirement | What it covers | Phase | Proof |
|---|---|---|---|
| R1 Organization | Fields, required name, website format, industry suggestions | 2, 3, 5 | `test_organizations_api.py`, `schemas.test.ts`, `OrganizationForm.test.tsx`, `organizations.spec.ts` |
| R2 Contact | Fields, email format, optional organization, status starting as lead | 2, 3, 5 | `test_contacts_api.py`, `schemas.test.ts`, `contacts.spec.ts` |
| R3 Deal | Fields, value in whole dollars (stored as cents), probability range, close date required for Won and Lost, contact picker, position | 2, 3, 5, 7 | `test_deals_api.py`, `test_persistence.py`, `schemas.test.ts`, `DealForm.test.tsx`, `deals.spec.ts` |
| R4 Activity | Type, one contact or one deal, description, date and time, follow-up, done | 2, 3, 6 | `test_activities_api.py`, `activities.spec.ts` |
| R5 Stage change | Written on create and every stage change; wording and time editable; deletable | 2, 3, 6 | `test_deals_api.py`, `test_stage_changes_api.py`, `activities.spec.ts` |
| R5a Furthest stage | Kept on the deal, never goes backwards, used by the funnel | 2, 3 | `test_rules.py`, `test_stage_changes_api.py` |
| R6 Usual probabilities | 10, 20, 40, 60, 100 and 0% | 2 | `test_rules.py` |
| R7 Changing stage | Probability, close date, moving back, top of the new column, from any screen | 2, 3, 5, 7 | `test_rules.py`, `test_deals_api.py`, `deals.spec.ts`, `pipeline.spec.ts` |
| R8 Late deal | Open, with a close date before today | 2, 3, 5, 7 | `test_rules.py`, `DealCard.test.tsx`, `deals.spec.ts`, `pipeline.spec.ts` |
| R9 Expected revenue | Value times probability over open deals | 3, 7, 8 | `test_dashboard.py`, `pipeline.test.ts`, `pipeline.spec.ts`, `dashboard.spec.ts` |
| R10 Follow-ups | Overdue, coming up in 7 days, gone once done | 2, 3, 6, 8 | `test_rules.py`, `test_dashboard.py`, `format.test.ts`, `dashboard.spec.ts` |
| R11 Deleting | What happens to linked records, and the confirmation's counts | 2, 3, 5, 6 | API test for each record type, `test_stage_changes_api.py`, `ConfirmDelete.test.tsx`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| R12 Timelines | Deal, contact and organization timelines, newest first, no duplicates, source shown | 3, 6 | `test_timelines.py`, `Timeline.test.tsx`, `activities.spec.ts`, `organizations.spec.ts` |
| R13 Navigation | Top bar, opens on the dashboard, a URL for every record, refresh and back button | 4 | `startup.spec.ts` |
| R14 Tables | Search, sort, 25 a page, add, edit, delete, URL state, 1,000 records | 5 | `DataTable.test.tsx`, `test_persistence.py` (1,000 deals), table specs, by hand (1,000 records) |
| R15 Contacts filter | Status filter with counts, together with search | 5 | `contacts.spec.ts` |
| R16 Record pages | Details, linked records, timeline, Edit and Delete, deal's late warning | 6 | `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| R17 Logging activities | Log, edit, delete, Done; editing stage-change entries | 6 | `Timeline.test.tsx`, `activities.spec.ts` |
| R18 Pipeline board | Columns, totals, 90 days, drag anywhere, instant totals, put back on failure, add in a column, keyboard | 7 | `test_deals_api.py` (move), `pipeline.test.ts`, `DealCard.test.tsx`, `pipeline.spec.ts` |
| R19 Dashboard | Every figure, chart and list in D7, recalculated after changes | 3, 8 | `test_dashboard.py`, `Dashboard.test.tsx`, `dashboard.spec.ts` |
| R20 Keeping data | Every change saved to SQLite, kept after refresh, restart and later upgrades | 2, 3 | `test_persistence.py`, `test_migrations.py`, refresh checks in every table spec, by hand (restart) |
| R21 Commands | `npm run dev`, `npm run seed`, `npm test` | 1, 2, 9 | Phase 1 failing-test check, `test_persistence.py`, `reset.spec.ts`, by hand (`npm run dev` opens the dashboard) |
| R22 Sample data | Size, spread and dates of the sample data (D10) | 2 | `test_seed.py`, `startup.spec.ts` |
