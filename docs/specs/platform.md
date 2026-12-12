# Spec: Platform: running it, deploying it, architecture and code layout

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**8. "One command" still needs some setup first.** `npm run dev` only works once Node, Python, uv and the npm packages are installed. Playwright also needs Google Chrome. Signing in against Supabase needs a Supabase project, with its settings in `.env` (R21). `docs/STATUS.md` lists those prerequisites, plus a one-time `npm install`. After that, `npm run dev` starts everything and opens the browser on the dashboard. `npm run dev:offline` needs no Supabase project and no internet connection.

**10. What "today" means.** Late deals, overdue follow-ups, close dates and the dashboard all depend on today's date. The browser sends its local date with each request, and the backend uses it as today. Each user then sees what's late on their own calendar, and no time zone database or new dependency is needed. Times are still stored in UTC (D2).

**15. Which database dev and seed use.** `npm run dev` uses `DATABASE_URL` when it's set (Postgres on Supabase) and the local SQLite file when it isn't. `npm run seed` works freely on SQLite. Against Postgres it refuses unless given an explicit confirmation flag, so nobody wipes the team's data by accident.

## Requirements

### Screens and behavior

**R20 Keeping data**: every change is saved to the database as soon as it's made: Postgres on Supabase, or the local SQLite file in development (decision 15). Everyone signed in works on the same data. Nothing is kept only in the browser, apart from the theme choice (R24, decision 11) and the sign-in session (D14).

**R21 Commands** (npm scripts at the repo root):
- `npm run dev` starts the backend and the frontend together and opens the dashboard in the browser. It uses `DATABASE_URL` from `.env` when it's set, and the local SQLite file when it isn't (decision 15). Sign-in uses `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from `.env`; if either is missing, it stops with a message naming them and suggesting `npm run dev:offline`.
- `npm run dev:offline` starts the same app on the local SQLite file, with a stand-in for Supabase Auth on this computer (decision 16) and one test user, whose email and password are in `docs/STATUS.md`. It never reaches Supabase, and it's how ui-check signs in.
- `npm run seed` empties every table and refills it with fresh sample data, in the database `npm run dev` would use. It doesn't delete the database file, because Windows won't delete a file the running app has open. It brings the database up to date first if it's new. Against Postgres it refuses, naming the database host, unless run as `npm run seed -- --confirm-postgres` (decision 15).
- `npm test` runs every test (backend, frontend and end to end), runs all three even if one fails, and fails if any test fails. `npm run test:backend`, `npm run test:frontend` and `npm run test:e2e` run one suite each. No test reads `.env` or reaches Supabase.
- `npm run load:many`, with `npm run dev:offline` running, signs in as the test user and adds 100 organizations, 1,000 contacts and 1,000 deals through the API, to try the tables at scale. `npm run seed` takes them away again.
- `npm run api:types` regenerates the frontend's API types after the backend's API changes (D3).
- `npm run build` builds the frontend into `frontend/dist`. `npm start` then runs the app the way Render does (R30): one server on port 8000 serving the built frontend and the API, using the settings in `.env`.

**R23 Allowed host names**: the backend answers only requests addressed to `localhost`, `127.0.0.1` or, on Render, the service's own onrender.com address (`RENDER_EXTERNAL_HOSTNAME`, which Render sets), so a web page using DNS rebinding can't reach it under another name. `ACCOUNTABLE_ALLOWED_HOSTS` (comma-separated) replaces that list, for running it under another name.

**R30 Deploying**: the app runs on Render's free plan as one web service, answering at its onrender.com address. FastAPI serves the built frontend and the API. Migrations run when it starts, and an empty database gets the sample data. `render.yaml` describes the service, and the Supabase settings are entered in Render, never written in the file. The app then needs an internet connection, for Supabase. The tests still run without one.

## Design

### D1 Architecture

```
browser (React + Vite; port 5173 in development)
   |  sign-in  ->  Supabase Auth (email and password)
   |  /api/*  with the access token  (Vite dev proxy in development)
FastAPI (uvicorn, port 8000; serves the built frontend too, with npm start and on Render)
   |  SQLAlchemy Core
Postgres on Supabase  (DATABASE_URL)
or the SQLite file  data/accountable.db  (git-ignored), when DATABASE_URL isn't set
```

**Settings** (in `.env` on a developer's computer, git-ignored; entered in Render's dashboard on Render):

| Setting | Read by | Use |
|---|---|---|
| `DATABASE_URL` | backend | The database. Not set means the local SQLite file `sqlite:///data/accountable.db` |
| `SUPABASE_URL` | backend and frontend | The Supabase project, for sign-in (frontend) and its public signing keys (backend, D14) |
| `SUPABASE_PUBLISHABLE_KEY` | frontend | Supabase's publishable key, the only key the browser holds |

- The npm scripts that need settings (`dev`, `dev:offline`, `seed`, `build`, `start`) run through `scripts/run.mjs`, which loads `.env` when there is one and then runs the command, the same way on Mac, Linux and Windows. Vite reads the two settings the browser needs itself (D14). Values already set in the environment win over `.env`, which is how the tests set their own. `.env.example` lists the three settings with no values.
- Supabase's connection string can be pasted as it is: the backend turns `postgres://` and `postgresql://` into `postgresql+psycopg://`. Use Supabase's session pooler string, which works over IPv4, as Render needs.
- The tests always pass their own SQLite database URL and never read `.env`, so they never touch real data.
- The database schema is managed with Alembic migrations, in `backend/migrations/`, starting with one migration that creates every table. When the backend starts, it brings the database up to date (`alembic upgrade head`), then loads the sample data if the database is empty. Later schema changes are new migrations, so the team's data survives every upgrade. Migrations use Alembic's table operations, with no raw SQL, and batch mode, which SQLite needs to change existing tables. The same migrations run on SQLite and Postgres.
- On Postgres, every table has row-level security on, with no policies (migration 0003, and every later migration that creates a table). The backend owns the tables, so it isn't affected, while the roles Supabase's Data API uses for the publishable key can't read or change a row, even if they're granted access to a table later. Alembic has no table operation for this, so it's the one place a migration uses raw SQL, and only on Postgres; SQLite has no row-level security.
- The engine is created once when the app starts, from the database URL. Each request gets its connection and transaction through FastAPI's standard dependency feature (`Depends`), which is also how tests swap in their own database. Route handlers are plain `def` functions, not `async def`, because SQLAlchemy Core is used synchronously.
- For SQLite only, every connection runs `PRAGMA foreign_keys = ON`, so the database itself enforces the delete rules in R11, and replaces `lower` so search matches as it does on Postgres (D15). Postgres enforces foreign keys without this.
- Every `/api` route needs a signed-in user (D14). FastAPI's own documentation pages are turned off, and `npm run api:types` reads the API description from the code, not over HTTP.
- Each request may carry `X-Local-Date` (`YYYY-MM-DD`), the browser's local date, which the frontend sends with every request. `clock.today()` returns it for that request (decision 10). Without it, today is the server's date in UTC. A date that isn't valid, or is more than a day from the server's date in UTC, gets 422, but only after the token check, so a signed-out request gets 401 whatever its date.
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
| Sign-in in the browser | `@supabase/supabase-js` |
| Backend | FastAPI, Pydantic v2, SQLAlchemy Core, Alembic, uvicorn |
| Postgres driver | psycopg 3 (`psycopg[binary]`) |
| Checking sign-in tokens | PyJWT with its crypto extra (`pyjwt[crypto]`), including its client for Supabase's public signing keys |
| API types for the frontend | `openapi-typescript`, generating TypeScript types from the backend's OpenAPI description |
| Tests | pytest + httpx2 (backend; the HTTP client FastAPI's test client asks for), Vitest + Testing Library (frontend), Playwright Test with `channel: "chrome"` (end to end) |

### D11 Code layout

```
package.json            root scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock   includes pytest settings (pythonpath = ["."])
alembic.ini
render.yaml             the Render web service (D16)
.env.example            the three settings, with no values (D1)
scripts/run.mjs         loads .env, then runs a command or the dev processes (D1)
backend/app/            main.py (also serves the built frontend), config.py, clock.py,
                        auth.py (token check and the current user),
                        authors.py (who added and last changed a record),
                        db.py (tables, engine, connection dependency),
                        schemas.py, rules.py, timeline.py, seed.py, load_many.py,
                        routers/ (organizations, contacts, deals, activities, stage_changes,
                                  dashboard, meta, me, search)
backend/migrations/     Alembic env.py and versions/
backend/tests/          pytest
frontend/src/           main.tsx, App.tsx, routes/, components/ (including SignIn, UserMenu,
                        SearchBox), forms/, pipeline/, charts/,
                        api/ (generated openapi.json and schema.d.ts, client and query hooks),
                        lib/ (auth.ts: the Supabase client and session hook, format.ts,
                              highlight.ts: the matching part of a search result,
                              initials.ts, pipeline.ts, schemas.ts, stages.ts,
                              theme.ts: the theme, Light, Dark or System, and its hook),
                        styles/ (tokens.css, global.css, authors.css, search.css,
                                 sign-in.css, user-menu.css),
                        test/ (including fakeAuth.ts, the stand-in for lib/auth.ts)
frontend/index.html     includes the small script that applies the saved theme before the page draws (R24)
frontend/dist/          the built frontend (git-ignored)
e2e/                    Playwright tests, playwright.config.ts, auth.setup.ts (signs in once
                        for every test) and fake-auth.ts (the stand-in for Supabase Auth,
                        decision 16)
data/                   database file (git-ignored)
```

### D16 Deploying to Render

- `render.yaml` declares one web service on the free plan, with a Python runtime and Node 24 or later for the build.
- The build installs the packages and runs `npm run build` and `uv sync`. Vite reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from Render's environment at build time (D14).
- The start command is `uv run uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT`. Starting brings the database up to date and loads the sample data into an empty database (D1).
- `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are listed with `sync: false`, so Render asks for their values and the file holds none.
- The health check is `/`, the built frontend's page, because every API route needs a signed-in user.
- When `frontend/dist` exists, FastAPI serves its files, and any path outside `/api` that isn't a file gets `index.html`, so a refresh on a record's URL works. An unknown `/api` path still gets a JSON 404. Without `frontend/dist`, as in development, the backend serves only the API.
- On the free plan the service sleeps when nobody uses it, so the first request after a quiet spell takes longer.
