This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, or in a local SQLite database file when `DATABASE_URL` isn't set, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides the database and sign-in (Supabase Auth, with an email and password). The browser holds only Supabase's publishable key, and the backend checks the sign-in token on every request. The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, in `.env` on a developer's computer. The app is deployed to Render's free plan as one web service, described in `render.yaml`: FastAPI serves the built frontend and the API, and the Supabase settings are entered in Render, not written in the file.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, on Supabase when `DATABASE_URL` is set and on the local SQLite file when it isn't
- `npm run dev:offline` starts them on the local SQLite file with a stand-in for Supabase Auth, needing no Supabase project and no internet connection
- `npm run build` builds the frontend, and `npm start` then runs the app the way Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data; against Postgres it refuses unless run as `npm run seed -- --confirm-postgres`
- `npm run check` runs every check (secrets, formatting, linting, types, every test with coverage) and fails if any fails; `npm run check:quick` leaves out the end-to-end tests; `npm run format` fixes the formatting
- Hooks: a lefthook pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks; Claude Code's hooks (`.claude/settings.json`) run `npm run check:quick` when the agent finishes a turn and block edits to `.env`
- CI: a GitHub Actions workflow (`.github/workflows/ci.yml`) runs gitleaks, then `npm run check:quick` (no end-to-end tests), on every push to any branch

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a SQLite database of their own and sign in through a stand-in for Supabase Auth, so running them never changes your data, never reaches Supabase and needs no internet connection or secrets.
