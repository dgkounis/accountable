# Spec: Platform: running it, architecture and code layout

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**8. "One command" still needs some setup first.** `npm run dev` only works once Node, Python, uv and the npm packages are installed. Playwright also needs Google Chrome. `docs/STATUS.md` lists those prerequisites, plus a one-time `npm install`. After that, `npm run dev` starts everything and opens the browser on the dashboard.

**10. What "today" means.** Late deals, overdue follow-ups and close dates all depend on today's date. Today is the date on the computer the app runs on, which is right while the backend and browser run on the same machine. Times are stored in UTC (D2), so nothing stored has to change if the app is ever deployed, but "today" would then need to follow each user's time zone.

## Requirements

### Screens and behavior

**R20 Keeping data**: every change is saved to the SQLite database as soon as it's made. Nothing is kept only in the browser, apart from the light or dark choice (R24, decision 11).

**R21 Commands** (npm scripts at the repo root):
- `npm run dev` starts the backend and the frontend together and opens the dashboard in the browser.
- `npm run seed` empties every table and refills it with fresh sample data. It doesn't delete the database file, because Windows won't delete a file the running app has open. It brings the database up to date first if it's new.
- `npm test` runs every test (backend, frontend and end to end), runs all three even if one fails, and fails if any test fails. `npm run test:backend`, `npm run test:frontend` and `npm run test:e2e` run one suite each.
- `npm run load:many`, with `npm run dev` running, adds 100 organizations, 1,000 contacts and 1,000 deals through the API, to try the tables at scale. `npm run seed` takes them away again.
- `npm run api:types` regenerates the frontend's API types after the backend's API changes (D3).

**R23 Local only**: the backend answers only requests addressed to `localhost` or `127.0.0.1`, so a web page using DNS rebinding can't read the data. `ACCOUNTABLE_ALLOWED_HOSTS` (comma-separated) replaces that list, for running it under another name.

## Design

### D1 Architecture

```
browser (React + Vite, port 5173)
   |  /api/*  (Vite dev proxy)
FastAPI (uvicorn, port 8000)
   |  SQLAlchemy Core
SQLite file  data/accountable.db  (git-ignored)
```

- The database is set by a database URL in `ACCOUNTABLE_DATABASE_URL`, defaulting to `sqlite:///data/accountable.db`. The tests point it at a temporary file, so they never touch your data. Moving to another database, such as Postgres, is a change to this setting.
- The database schema is managed with Alembic migrations, in `backend/migrations/`, starting with one migration that creates every table. When the backend starts, it brings the database up to date (`alembic upgrade head`), then loads the sample data if the database is empty. Later schema changes are new migrations, so a salesperson's data survives every upgrade. Migrations use Alembic's table operations, with no raw SQL, and batch mode, which SQLite needs to change existing tables.
- The engine is created once when the app starts, from the database URL. Each request gets its connection and transaction through FastAPI's standard dependency feature (`Depends`), which is also how tests swap in their own database. Route handlers are plain `def` functions, not `async def`, because SQLAlchemy Core is used synchronously.
- For SQLite only, every connection runs `PRAGMA foreign_keys = ON`, so the database itself enforces the delete rules in R11. Postgres enforces foreign keys without this.
- `TrustedHostMiddleware` checks the `Host` header on every request (R23), with the allowed names from `backend/app/config.py`.
- `npm run dev` uses `concurrently` to start `uv run uvicorn backend.app.main:app --reload` and `vite --open`.

**Libraries** (popular, well-supported choices, as TECH_STACK.md asks):

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Data tables | TanStack Table |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts | Recharts |
| Forms and validation | React Hook Form + Zod |
| Dialogs, menus, popovers, checkbox | Radix UI primitives |
| Toasts | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Backend | FastAPI, Pydantic v2, SQLAlchemy Core, Alembic, uvicorn |
| API types for the frontend | `openapi-typescript`, generating TypeScript types from the backend's OpenAPI description |
| Tests | pytest + httpx2 (backend; the HTTP client FastAPI's test client asks for), Vitest + Testing Library (frontend), Playwright Test with `channel: "chrome"` (end to end) |

### D11 Code layout

```
package.json            root scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock   includes pytest settings (pythonpath = ["."])
alembic.ini
backend/app/            main.py, config.py, clock.py, db.py (tables, engine, connection dependency),
                        schemas.py, rules.py, timeline.py, seed.py, load_many.py,
                        routers/ (organizations, contacts, deals, activities, stage_changes, dashboard, meta)
backend/migrations/     Alembic env.py and versions/
backend/tests/          pytest
frontend/src/           main.tsx, App.tsx, routes/, components/, forms/, pipeline/, charts/,
                        api/ (generated openapi.json and schema.d.ts, client and query hooks),
                        lib/ (format.ts, pipeline.ts, schemas.ts, stages.ts, theme.ts: the mode and its toggle hook),
                        styles/ (tokens.css, global.css), test/
frontend/index.html     includes the small script that applies the saved mode before the page draws (R24)
e2e/                    Playwright tests and playwright.config.ts
data/                   database file (git-ignored)
```
