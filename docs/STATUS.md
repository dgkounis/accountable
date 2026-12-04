# Status

The MVP in `docs/plan.md` is built: all nine phases. `docs/intent.md` says what it is, `docs/spec.md` the requirements and design, and `docs/plan.md` how it was built and tested.

## Before you start

Install these once:

- Node.js 20 or later (with npm)
- [uv](https://docs.astral.sh/uv/), which also installs Python 3.12 for you
- Google Chrome (the end-to-end tests use it)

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

This starts the backend on port 8000 and the frontend on port 5173, and opens the browser on the dashboard. The first start creates `data/accountable.db` and loads the sample data. Your changes stay in that file between runs. Stop with Ctrl+C.

## Test

```
npm test
```

This runs the backend tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright in Chrome) one after another. It runs all three even when one fails, and fails if any test fails. The end-to-end tests start their own backend (port 8100) and frontend (port 5174) on a temporary database, so they never touch your data and can run while `npm run dev` is running.

To run one suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

## Reset the data

```
npm run seed
```

This empties the database and loads fresh sample data, dated around today. It works while `npm run dev` is running; refresh the browser afterwards.

## Other commands

- `npm run load:many`: with `npm run dev` running, adds 100 organizations, 1,000 contacts and 1,000 deals through the API, to try the tables at scale. `npm run seed` takes them away again.
- `npm run api:types`: after changing the backend's API, regenerates the frontend's API types. A backend test fails until you do.
- To use another database file, set `ACCOUNTABLE_DATABASE_URL`, for example `sqlite:///C:/path/to/other.db`.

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

Tests: 146 backend, 69 frontend unit and 43 end-to-end. `npm test` passes from a fresh copy of the repo, following only this file.

- **Test runner**: `npm test` now runs every suite even if an earlier one fails, and still fails overall. Fixed the pipeline test "drop higher and lower within a column": holding a card near the bottom of the window makes the page scroll, so the test's drag now follows the target card before dropping.
- **Design check against option B**: compared the dashboard and pipeline with the mockup screenshots in Chrome and fixed what differed: the Pipeline icon in the top bar, round steps on the revenue chart's axis, the deals-won axis, funnel bar widths, the stage table (monospace, unbroken row lines), follow-up spacing, link weight, and the Add deal and Older deals styles.
- **Fits any window size**: every page fills the window's width, and narrower windows rearrange (dashboard to two columns, then one; icon-only top bar; tables and the board scroll inside their own box) instead of scrolling the page sideways. `e2e/layout.spec.ts` checks every page from 1920 down to 768 px and resizing a live page.

## Checks by hand

The walkthrough in `docs/plan.md` (Proof, "Checks by hand"). Ticked items were checked while building, as noted. The rest are for a person to do in Chrome.

- [x] `npm run dev` serves the app and its API, and `npm run seed` brings back the sample data (checked by running them; `reset.spec.ts` covers seeding too)
- [x] Data survives a restart of `npm run dev` (checked on a scratch database; `test_persistence.py` covers it too)
- [x] With 1,000 records loaded (`npm run load:many`), searching, sorting and paging each take well under a second
- [x] The dashboard, pipeline, tables and record pages compared with option B in screenshots
- [x] The browser console stays empty: every end-to-end test fails on a console error
- [x] Nothing is loaded from the internet: every end-to-end test fails on a request outside localhost
- [ ] The browser opens on the dashboard when `npm run dev` starts
- [ ] Use every section and action the way a salesperson would: tables, the status filter, follow-ups, dragging cards, winning and losing deals
- [ ] Turn off the network and use the app

## Notes

- The Won and Lost deals in the sample data are spread over the past 12 months (D10), so the dashboard's comparison with the 12 months before shows a large rise. That is correct for the data, not a bug.
- The stage colors from the brand fail a strict check for telling colors apart (Coral and Marigold are close, Sea Mist is very light). Every chart labels each stage by name, so no stage is shown by color alone.
