# Plan: sign-in, search and a user menu

How `docs/changes/multi-user/intent.md` gets built. The spec already describes the product with this change in it: `docs/spec.md` and the area files `accounts.md` (decision 14, R25 to R28, D13, D14), `search.md` (R29, D15), `platform.md` (decisions 10 and 15, R20, R21, R23, R30, D1, D11, D16), `look.md` (R13, R24, D5), `data-and-api.md` (D2, D3), `testing.md` (decision 16, D12), and the smaller edits to `deals.md`, `activities.md`, `tables-and-record-pages.md`, `dashboard.md` and `sample-data.md`. This plan says which files change, in what order, what could go wrong and how we'll know it works.

## Files that change

The files are grouped into parts. Each file belongs to exactly one part, so each part can be built by a different agent without two of them editing the same file. A part can have work in more than one phase (the order of work below says when); it's still the only part that edits its files. Other parts may read its files and call what they export, through the interfaces named at the end of this section.

### Part A: database and settings (backend)

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]` and `pyjwt[crypto]` (the case for each is under "New dependencies" below) |
| `alembic.ini` | Its comment names `DATABASE_URL` |
| `backend/app/config.py` | `DATABASE_URL` replaces `ACCOUNTABLE_DATABASE_URL`, with the SQLite default when it isn't set. `postgres://` and `postgresql://` become `postgresql+psycopg://`. `supabase_url()`. The allowed hosts add `RENDER_EXTERNAL_HOSTNAME` when Render sets it; `ACCOUNTABLE_ALLOWED_HOSTS` still replaces the list (R23) |
| `backend/app/db.py` | The `users` table, `created_by` and `updated_by` on organizations, contacts, deals and activities, `changed_by` on stage changes (D2), and `SAMPLE_DATA_USER_ID = "sample-data"`. `pool_pre_ping` for Postgres, because the pooler drops idle connections while Render sleeps. `upgrade_database` turns SQLite's foreign keys off while migrations run and checks them afterwards (risk 1). Phase 2: on SQLite, each connection replaces `lower` with Python's (D15) |
| `backend/migrations/versions/0002_users_and_authors.py` | New. Creates `users`, adds the "Sample data" user, adds the author columns as nullable, credits every existing row to "Sample data", then makes them required with their foreign keys (batch mode, no raw SQL) |
| `backend/app/seed.py` | Every sample record, activity and stage change is by "Sample data". `reset` keeps the `users` table and makes sure the "Sample data" row exists. Against Postgres, `main` refuses, naming the host, unless given `--confirm-postgres`, and decides that before it connects (decision 15) |
| `backend/app/load_many.py` | Signs in as the test user at `npm run dev:offline`'s stand-in for Supabase Auth and sends the token with every request |
| `backend/tests/test_config.py` | New: the database URL forms and the allowed hosts |
| `backend/tests/test_db.py` | New: foreign keys on, and (phase 2) `lower` on SQLite matching Postgres for letters with accents |
| `backend/tests/test_migrations.py` | An empty database to head; a database with data at 0001 upgraded to head with every row credited to "Sample data" and every link kept |
| `backend/tests/test_seed.py` | Sample data authors; `seed` refusing a Postgres URL without the flag, without connecting |
| `backend/tests/test_persistence.py`, `backend/tests/test_security.py` | The new setting name; Render's host name allowed |

### Part B: sign-in, authors and the API (backend)

| File | Change |
|---|---|
| `backend/app/auth.py` | New. The one dependency that checks the token (D14): `Authorization: Bearer`, the signature against the public signing keys (a `SigningKeys` source the app is given, PyJWT's `PyJWKClient` on `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` by default, read again for an unknown key id), ES256 or RS256 only, expiry, audience `authenticated`, issuer `<SUPABASE_URL>/auth/v1`. Anything wrong is 401 `{"detail": "Sign in to continue"}`. Writes the `users` row only when it's new or the name or email changed. Exports `CurrentUser` |
| `backend/app/clock.py` | `today()` returns the request's `X-Local-Date` when there is one, otherwise the server's date in UTC (decision 10), through a context variable |
| `backend/app/main.py` | Every router included with the token check. FastAPI's documentation pages off. A small ASGI middleware reads `X-Local-Date` into the clock, with 422 for a bad date or one more than a day from the server's UTC date. Includes the `me` router, and `search` in phase 2. Serves `frontend/dist` when it exists, `index.html` for app paths, a JSON 404 for an unknown `/api` path (D16). `create_app` takes the signing keys and the frontend folder, so tests can pass their own |
| `backend/app/schemas.py` | `UserRef {id, name}`, `Me {id, name, email}`, `created_by` and `updated_by` on the record details, `by` on timeline entries, and (phase 2) the search results |
| `backend/app/timeline.py` | Each entry's `by`, joined from `users` |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `stage_changes.py` | Each write sets the author columns from `CurrentUser` (D2): a create sets `created_by` and `updated_by`, an edit or a move sets `updated_by`, a stage change sets `changed_by`, and editing a stage-change entry leaves `changed_by` alone. Each `GET` of one record returns `created_by` and `updated_by` |
| `backend/app/authors.py` | New: `added_by(user)` and `changed_by(user)`, the author columns for a write, and `record_authors(conn, table, id)`, the `created_by` and `updated_by` a record's `GET` returns, so the routers share one way of doing both |
| `backend/app/routers/me.py` | New: `GET /api/me` |
| `backend/app/routers/search.py` | New, phase 2: `GET /api/search` (D15) |
| `backend/tests/conftest.py` | One EC signing key for the session, a `make_token` helper, a signed-in `client` by default (so the existing tests keep working unchanged), an `anon_client`, a client for a second user, and the fixed clock patching the server's date instead of `today`, so `X-Local-Date` is real in every test. The environment's `DATABASE_URL` and `SUPABASE_URL` are cleared for every test |
| `backend/tests/helpers.py` | Unchanged unless a helper needs the user |
| `backend/tests/test_auth.py`, `test_authors.py`, `test_local_date.py`, `test_serving.py` | New (see Proof) |
| `backend/tests/test_search.py` | New, phase 2 |
| `frontend/src/api/openapi.json`, `frontend/src/api/schema.d.ts` | Regenerated with `npm run api:types` each time this part changes the API |

### Part C: sign-in screen and the app shell (frontend)

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/supabase-js` |
| `frontend/vite.config.ts` | Reads exactly `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (environment first, then the root `.env`) when Vite serves or builds, and gives them to the app through `define`, never through an env prefix (risk 3). In Vitest's test mode it reads no `.env` and defines placeholders |
| `frontend/src/lib/auth.ts` | New. The Supabase client, `useSession()`, `signIn(email, password)` with the two error messages in D13, `signOut()` and `getAccessToken()` |
| `frontend/src/api/client.ts` | Every request sends `Authorization: Bearer <token>` and `X-Local-Date`. A 401 ends the session in this browser, which brings back the sign-in screen (R27) |
| `frontend/src/api/hooks.ts` | `useMe()` |
| `frontend/src/api/types.ts` | `Me` and `UserRef` |
| `frontend/src/components/SignIn.tsx`, `frontend/src/styles/sign-in.css` | New. The sign-in screen (D13) |
| `frontend/src/App.tsx` | Shows the sign-in screen at the page's own URL while signed out, the app once signed in, and clears the query cache on signing out. `App` takes an optional query client, so each test can give it a fresh one |
| `frontend/src/components/TopBar.tsx` | Phase 2 adds the search box; phase 3 swaps the dark mode button for the user menu (D5) |
| `frontend/src/styles/global.css` | Top bar spacing for the search box and the menu button; phase 3 deletes the `.theme-toggle` rules |
| `frontend/src/test/fakeApi.ts`, `render.tsx`, `setup.ts`, `fakeAuth.ts` (new) | `fakeApi` records each request's headers; `setup.ts` swaps the auth module for `fakeAuth.ts`, a stand-in signed in by default that tests can sign out, so no test reaches a Supabase client |
| `frontend/src/lib/auth.test.ts`, `frontend/src/components/SignIn.test.tsx` | New |
| `frontend/src/App.test.tsx`, `frontend/src/api/client.test.ts`, `frontend/src/api/hooks.test.tsx`, `frontend/src/components/layout.test.tsx` | Updated |
| `e2e/sign-in.spec.ts` | New |

### Part D: who added it, on screen (frontend)

| File | Change |
|---|---|
| `frontend/src/components/RecordLayout.tsx`, `frontend/src/styles/authors.css` (new) | An authors block for the bottom of the details panel: "Added by Priya Shah on 3 Dec", and "Last changed by Sam Lee on 5 Dec" unless the record hasn't changed since it was added (D9) |
| `frontend/src/routes/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` and their tests | Show the authors block |
| `frontend/src/components/Timeline.tsx`, `Timeline.test.tsx` | "10:42 · Priya Shah" on each entry |
| `frontend/src/routes/Dashboard.tsx`, `Dashboard.test.tsx` | Recent activity shows who added each entry (D7) |
| `frontend/src/test/factories.ts` | Records and entries carry `created_by`, `updated_by` and `by` |
| `e2e/authors.spec.ts` | New |

### Part E: search box (frontend)

| File | Change |
|---|---|
| `frontend/src/api/search.ts` | New. `useSearch(text)` through TanStack Query, keeping the last results on screen until new ones arrive |
| `frontend/src/lib/highlight.ts`, `highlight.test.ts` | New. Splits a name into the part that matches and the rest, ignoring case |
| `frontend/src/components/SearchBox.tsx`, `SearchBox.test.tsx`, `frontend/src/styles/search.css` | New. The box, the combobox results panel, the groups, "Search all contacts for 'acme'", the empty state and the keyboard (R29, D15), narrowed to 180 px below 1024 px |
| `e2e/search.spec.ts` | New |

### Part F: theme and user menu (frontend)

| File | Change |
|---|---|
| `frontend/src/lib/theme.ts`, `theme.test.ts` | The choice becomes Light, Dark or System, saved under the same key. System follows `prefers-color-scheme`, including changes while the page is open. `useTheme()` still returns the mode on screen (light or dark), so `App.tsx`'s toaster needs no change; `useThemeChoice()` and `setThemeChoice()` are new |
| `frontend/index.html` | The inline script also applies dark mode for a saved "system" when the device is dark |
| `frontend/src/test/pageStart.ts` | Runs the new inline script, with a stand-in for `matchMedia` |
| `frontend/src/lib/initials.ts`, `initials.test.ts` | New. Initials from a name or an email (D13) |
| `frontend/src/components/UserMenu.tsx`, `UserMenu.test.tsx`, `frontend/src/styles/user-menu.css` | New. The Radix dropdown menu (R28, D13) |
| `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.test.tsx` | Deleted once the top bar uses the menu |
| `e2e/theme.spec.ts` | Rewritten for the menu and System |

### Part G: stand-in for Supabase Auth, commands, end-to-end harness and Render

| File | Change |
|---|---|
| `e2e/fake-auth.ts` | New (decision 16). A Node server on built-in modules only: password sign-in, token refresh, sign-out and the public signing keys, with CORS for the browser. It makes a new ES256 key each time it starts and knows one test user. Run with `node e2e/fake-auth.ts --port <n>` |
| `e2e/env.ts` | The stand-in's port (8101), the test user's email, password and name, and `DATABASE_URL` in place of `ACCOUNTABLE_DATABASE_URL` |
| `e2e/tsconfig.json` | `allowImportingTsExtensions`, so `fake-auth.ts` can import `./env.ts` when Node runs it directly |
| `e2e/playwright.config.ts` | Starts the stand-in too; points the backend and Vite at it; a `setup` project that signs in once and saves the session, which every other test reuses |
| `e2e/auth.setup.ts`, `e2e/signIn.ts` | New. Signs in as the test user through the sign-in screen; `signIn.ts` is the helper it shares with the sign-in and theme specs |
| `e2e/fixtures.ts`, `e2e/api.ts` | The new setting name; `api.ts` gets a token from the stand-in and sends it |
| `e2e/startup.spec.ts`, `e2e/reset.spec.ts` and any other existing spec that breaks | Only what signing in changes |
| `scripts/run.mjs` | New. Loads `.env` when there is one (values already in the environment win), then runs a command or, for `dev` and `dev:offline`, starts the processes through `concurrently`'s API. `dev` stops with a message naming `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` if either is missing, suggesting `npm run dev:offline`. `dev:offline` sets the SQLite database and the stand-in's address itself, whatever `.env` says, and starts the stand-in on port 8001 |
| `package.json` (root) | `dev`, `dev:offline`, `seed`, `build`, `start` through `scripts/run.mjs`; Prettier covers `scripts/`. No new npm packages here |
| `eslint.config.js` | Node globals for `scripts/**/*.mjs` |
| `.env.example` | New. The three setting names, with no values |
| `render.yaml` | New (D16): one free web service, Python runtime, `NODE_VERSION` 24 or later, the build and start commands, health check `/`, and the three settings with `sync: false` |

### Lead: docs and agents

| File | Change |
|---|---|
| `docs/changes/multi-user/plan.md` | This plan, kept in step with what was built |
| `docs/STATUS.md` | Prerequisites (a Supabase project with asymmetric JWT signing keys, people added in its dashboard with a display name), the new commands, the test user's email and password, progress |
| `docs/specs/platform.md` | D1: the npm scripts load `.env` through `scripts/run.mjs`, not `uv run --env-file`. D11: `scripts/`, `.env.example`, the new stylesheets, `e2e/auth.setup.ts` |
| `docs/specs/accounts.md` | D14: if the public signing keys can't be read, 503, not 401 (risk 4) |
| `docs/specs/testing.md` | D12: anything the built tests add or change |
| `docs/spec.md` | Only if an area file or ID is added or moved |
| `README.md` | The new commands, briefly |
| `.claude/agents/ui-check.md` | Runs against `npm run dev:offline`, signs in as the test user, checks the sign-in screen, the search panel and the user menu, and switches mode through the menu |

No new color tokens: the sign-in screen, search panel and user menu use the tokens D4 already has, and the new stylesheets write no colors (the token test checks that).

### Interfaces between parts

Agreed before the parts start, so they can work at the same time:

- Backend: `auth.CurrentUser` gives `User(id, name, email)`; `db.SAMPLE_DATA_USER_ID`; `create_app(database_url, *, signing_keys=..., frontend_dir=...)`.
- API: the shapes in D3 and D14. Part B regenerates the frontend types; frontend parts never edit them.
- Frontend: `lib/auth.ts` exports `useSession`, `signIn`, `signOut`, `getAccessToken`; `api/hooks.ts` exports `useMe`; `lib/theme.ts` exports `useTheme`, `useThemeChoice`, `setThemeChoice`; `SearchBox` and `UserMenu` are components with no props.
- End to end: `e2e/env.ts` exports the ports and the test user; `e2e/fixtures.ts` exports `test` and `expect` as now.

### New dependencies

The intent allows none unless the plan makes the case. Three are needed, and no others (no `cross-env`, `dotenv`, `jose` or `tsx`: the scripts and the stand-in use Node's built-ins).

- `@supabase/supabase-js`: Supabase's own client. It signs in, keeps the session and refreshes the token before it runs out. Doing that by hand means re-creating its storage and refresh timing, which is where sign-in bugs live.
- `psycopg[binary]`: SQLAlchemy needs a Postgres driver, and psycopg 3 is the maintained one. The binary wheels mean nothing compiles on Windows or Render.
- `pyjwt[crypto]`: checking an ES256 or RS256 signature needs real cryptography, and PyJWT's `PyJWKClient` reads and caches the public keys and reads them again for a new key id. The `crypto` extra brings `cryptography`, which the unit tests also use to make their own keys.

## Order of work

Three phases. Each ends with `npm run check` passing and `docs/STATUS.md` and this plan brought up to date by the lead. Within a phase, the steps marked "at the same time" can go to different agents.

### Phase 1: sign-in and the database

1. **At the same time:**
   - Part A: dependencies, settings, the `users` table and author columns, migration 0002, the foreign-key handling in `upgrade_database`, sample data authors, `seed --confirm-postgres`, and their tests.
   - Part G: `e2e/fake-auth.ts`, `scripts/run.mjs`, the root scripts, `.env.example`, `eslint.config.js`.
   - Part C: `@supabase/supabase-js`, `vite.config.ts`, `lib/auth.ts`, the sign-in screen, the request headers in `client.ts`, and their unit tests, against stubs.
2. Part B, once Part A's tables exist: `auth.py`, the clock and middleware, authors on every write and read, `GET /api/me`, the conftest changes, its tests, then `npm run api:types`.
3. **At the same time,** once the types are regenerated:
   - Part C: the sign-in gate in `App.tsx`, `useMe`, `types.ts`, `e2e/sign-in.spec.ts`.
   - Part D: the authors block, timeline names, recent activity, factories, `e2e/authors.spec.ts`.
   - Part G: the Playwright config with the stand-in and the `setup` project, `api.ts`, fixtures, and any existing spec that breaks.
   - Part A: `load_many.py`.
4. **At the same time:** Part B serves `frontend/dist` (`test_serving.py`); Part G writes `render.yaml`.
5. Lead: `npm run check`; `ui-check.md` signs in through `npm run dev:offline`; the docs.

At the end of phase 1 the app needs a sign-in, every record shows who added it, and it runs on Supabase or SQLite. The top bar still has the dark mode button.

### Phase 2: search

1. **At the same time:**
   - Part A: replace `lower` on SQLite, with its test in `test_db.py`.
   - Part B: `routers/search.py`, its schemas, `test_search.py`, then `npm run api:types`.
   - Part E: `highlight.ts`, `SearchBox.tsx` and its stylesheet and tests, against fake results.
2. Part E: `api/search.ts` once the types are regenerated, then `e2e/search.spec.ts`.
3. Part C: the search box in `TopBar.tsx` and `layout.test.tsx`.
4. Lead: `npm run check`, the docs.

### Phase 3: the user menu

1. Part F: Light, Dark or System in `theme.ts`, the inline script, `pageStart.ts`, `initials.ts`, `UserMenu.tsx` and its stylesheet and tests.
2. Part C: the user menu in place of the dark mode button in `TopBar.tsx`, the `.theme-toggle` rules gone from `global.css`, `layout.test.tsx`.
3. Part F: delete `ThemeToggle.tsx` and its test; rewrite `e2e/theme.spec.ts`.
4. Lead: `npm run check`; the `ui-check` agent on every page in light and dark, plus the sign-in screen, search panel and menu; the checks by hand (Proof); `ui-check.md` switches mode through the menu; the docs, checked against what was built, not this plan.

## Risks

1. **A migration on SQLite could delete data.** Batch mode rebuilds a table by dropping it, and with foreign keys on, dropping `deals` cascades to its activities and stage changes, and dropping `organizations` empties contacts' organization. `upgrade_database` turns foreign keys off on SQLite before it opens the migration's transaction (the setting does nothing inside one), runs `PRAGMA foreign_key_check` afterwards, and turns them back on. `test_migrations.py` upgrades a 0001 database with linked rows and checks every count and link survived.
2. **A test could reach Supabase or read `.env`.** Vitest runs Vite's config, which would read `.env`; pytest runs in a shell that might have `DATABASE_URL` set; Playwright inherits the environment. So `vite.config.ts` reads nothing in test mode, `conftest.py` clears the settings for every test, and the Playwright config sets every setting for each server. The e2e guard already fails any request outside localhost. `npm run check` is run by hand with and without real settings in `.env`.
3. **A secret could reach the browser.** Exposing an env prefix such as `SUPABASE_` would also bundle any secret key someone adds to `.env` later. `vite.config.ts` names the two settings it passes, and nothing else. By hand: build with a dummy extra `SUPABASE_` setting and search `frontend/dist` for it.
4. **Checking tokens.** Only ES256 and RS256 are accepted, so a token signed with HS256 or "none" can't pass. Expiry gets PyJWT's check with a few seconds' leeway for clock drift. If Supabase's keys can't be fetched, everyone's requests would get 401 and sign them out, so that case is a 503 instead and the frontend shows its usual error (a small spec change to D14). Unit tests use a key source made in the test, so they never fetch anything.
5. **Two first requests from the same new person** could both try to insert their `users` row on Postgres. The write uses the dialect's insert-on-conflict (SQLite and Postgres both have it in SQLAlchemy), so the second does nothing.
6. **"Today" in a thread.** Route handlers are plain functions run in a thread pool, and a context variable set inside a dependency wouldn't reach them. The ASGI middleware sets it before the route runs, and the thread copies it. `test_local_date.py` checks late deals, follow-ups, the dashboard and Won's close date all follow the header.
7. **The stand-in for Supabase Auth could drift from the real thing.** supabase-js might call an endpoint or send a header the stand-in doesn't expect, or need CORS answers for its preflight requests. The stand-in answers only what the app calls, and anything else is a 404 that fails the e2e console check. Signing in against the real Supabase is a check by hand.
8. **Node running `fake-auth.ts` directly** strips types but doesn't resolve extension-less imports or support enums. It imports only `node:` modules and `./env.ts`, with erasable syntax only.
9. **Unit tests must each finish in under a second.** Making an RSA key takes too long, so the tests use one EC key per session; a test that runs `seed` as a subprocess may already be slow and moves in-process if it is. Measured as part of Proof.
10. **Postgres isn't covered by the tests**, which run on SQLite only: the 0002 migration on Postgres, `timestamptz`, `lower` on letters with accents (which also depends on the database's locale), and the session pooler. These are checks by hand against a real Supabase project, before deploying.
11. **Render.** Its Python runtime may not offer Node 24 for the build, its health check may not send a host name R23 allows, and it may not run `uv` as expected. All three are checked on the first deploy. The fallbacks are a Dockerfile, and letting the health check path through the host check, each with a spec update. The free plan sleeps, so the first request after a quiet spell is slow, which is expected.
12. **The top bar gets crowded** with the search box and the menu button at 768 to 1024 px. `e2e/layout.spec.ts` already checks every page down to 768 px with no sideways scroll.
13. **Parallel parts drifting.** The interfaces above are fixed before any part starts, the generated API types have one owner (Part B), the frontend test helpers have one (Part C), and the lead runs `npm run check` at the end of each phase.

## Proof

### Unit tests: backend (pytest)

Each test uses a fresh temporary SQLite database and never reads `.env` or reaches the network.

- `test_auth.py`: every `/api` route (read from the app's routes, so a new route can't be missed) refuses with no token, an expired token, a token signed with another key, an HS256 token, and a wrong audience or issuer, each with 401 and "Sign in to continue"; a good token is accepted; a token with a new key id makes the key source read its keys again, once; the `users` row is written for a new person, rewritten when the name or email changes, and left alone otherwise; the name is the display name, or the email when there's none (decision 14); `GET /api/me`; keys that can't be read give 503.
- `test_authors.py`: `created_by` and `updated_by` on creating and editing an organization, contact, deal and activity, by two different users; a move sets `updated_by` and the stage change's `changed_by`; editing a stage-change entry keeps `changed_by`; a `created_by`, `updated_by` or `by` sent in a request is ignored (R26); each timeline entry's `by`, and the dashboard's recent activity.
- `test_local_date.py`: late deals, overdue and coming-up follow-ups, the dashboard figures and Won's close date follow `X-Local-Date`; no header falls back to the server's UTC date; a malformed date, and one more than a day away, get 422 (decision 10).
- `test_search.py`: part of a name in any case for each kind of record; "zoë" finds "ZOË"; `%` and `_` match themselves; at most 6 of each; sorted by name; spaces trimmed; an empty `q` gives three empty lists; each result's fields (D15).
- `test_serving.py`: a file from the built frontend, `index.html` for an app path such as `/deals/5`, a JSON 404 for an unknown `/api` path, and only the API when there's no built frontend (D16).
- `test_config.py`: the SQLite default; `postgres://` and `postgresql://` turned into the psycopg form, and a URL already in that form left alone; Render's host name added to the allowed hosts; `ACCOUNTABLE_ALLOWED_HOSTS` replacing the list.
- `test_db.py`: foreign keys on; on SQLite, `lower` changes letters with accents and passes NULL through.
- `test_migrations.py`: an empty database to head; a database with linked data at 0001 upgraded to head, every row credited to "Sample data", every count and link unchanged, and `foreign_key_check` clean.
- `test_seed.py`: every sample record, activity and stage change is by "Sample data"; `seed` refuses a Postgres URL without `--confirm-postgres`, naming the host, without creating an engine.
- `test_security.py`, `test_persistence.py`, `test_openapi.py` and every existing test still pass, signed in through the default `client`.

### Unit tests: frontend (Vitest)

- `lib/auth.test.ts`: a wrong email or password gives "Email or password is wrong."; an unreachable service gives the connection message; the session hook follows sign-in and sign-out.
- `components/SignIn.test.tsx`: labelled fields, Enter signs in, "Signing in" while checking with the button disabled, both errors, the "New here?" line.
- `App.test.tsx`: signed out, the sign-in screen shows at the page's URL with no top bar; after signing in, that page opens; a 401 brings the sign-in screen back at the same URL; signing out clears the cached records.
- `api/client.test.ts`: every request sends the access token and the local date; a 401 ends the session.
- `api/hooks.test.tsx`: `useMe`.
- Record page tests and `Timeline.test.tsx`, `Dashboard.test.tsx`: "Added by" and "Last changed by" with short dates, the second line left out for an unchanged record; who added each timeline entry and recent activity entry.
- `lib/highlight.test.ts` and `components/SearchBox.test.tsx`: groups with their headings, at most 5 rows with the "Search all contacts for 'acme'" link to `/contacts?q=acme`, the matching part in semibold, "No matches for 'acme'", an empty box closing the panel, the last results kept while new ones load, the combobox roles and accessible name, and the keyboard: `/` outside a field (and not inside one), the arrow keys, Enter and Escape.
- `lib/theme.test.ts` and the page-start script test: choosing Light, Dark and System; saving and picking up the choice; System following the device, including a change; leaving System stops following; the inline script applying dark for System on a dark device.
- `lib/initials.test.ts` and `components/UserMenu.test.tsx`: "Priya Shah" is "PS", a one-word name and an email give one letter; the button's accessible name; the name and email; the three theme items with a check by the current one; Sign out; opening and moving through it with the keyboard.
- `components/layout.test.tsx`: the top bar's order: sections, search box, New deal, user menu.
- `styles/tokens.test.ts`: unchanged, and it now also covers the new stylesheets, none of which writes a color.

### End to end (Playwright, Chrome)

The tests run their own backend, frontend and stand-in for Supabase Auth on a temporary SQLite database, sign in once through the sign-in screen in the `setup` project, and fail on any console error or request outside localhost.

- `sign-in.spec.ts`: signed out, every page shows the sign-in screen at its own URL and every API route refuses; a wrong password is refused with the message; signing in on a deal's URL opens that deal; the session survives a reload; signing out comes back to the sign-in screen with no records on the page.
- `authors.spec.ts`: a new organization, contact, deal and activity, and a stage change made by dragging a card, show the test user's name; the sample data shows "Sample data"; the dashboard's recent activity shows who.
- `search.spec.ts`: finding an organization, a contact and a deal by part of a name in another case; opening one with the mouse and one with the keyboard; the "Search all" link opening the searched table.
- `theme.spec.ts`: a fresh browser opens in light mode; Dark in the user menu switches the page and a dialog to dark; System follows the emulated device setting, including a change while the page is open; the choice survives moving between pages, a reload, and signing out and in.
- Every existing spec (startup, organizations, contacts, deals, pipeline, activities, dashboard, reset, layout from 1920 down to 768 px) passes, signed in.

### Speed

`uv run pytest --durations=0` and Vitest's per-test times show every unit test, old and new, under a second on this computer.

### Checks by hand

1. `npm run check` passes with the real settings in `.env`, and again with no `.env` (success criterion 1).
2. `npm run dev` against Supabase: migrations ran, the sample data loaded, signing in works with a real person, a wrong password is refused, and `npm run seed` refuses without `--confirm-postgres`.
3. On Supabase, search for "zoë" finds a record named "ZOË".
4. A second person signs in from another browser, sees the same data, and their name shows on what they add.
5. `npm run build` with a dummy extra `SUPABASE_` setting, then search `frontend/dist`: only the URL and the publishable key are there.
6. `npm run build` and `npm start` on this computer, signed in against Supabase: every page, a refresh on a record's URL, and `/` answering (success criterion 6).
7. Deploy to Render: the build finds Node, the health check passes the host check, signing in works at the onrender.com address, and the first request after it sleeps still works.
8. The `ui-check` agent, signed in through `npm run dev:offline`, on every page in light and dark, plus the sign-in screen, the search panel and the user menu.

## As built

Where the build differs from the plan above, or adds to it:

- `backend/app/authors.py` (Part B) holds the author columns for writes and the `created_by` and `updated_by` for reads, so the five routers share them.
- A new deal's `updated_at` equals its `created_at`, so a record page shows no "Last changed by" line for a deal nobody has edited (D9). The follow-up write that sets its position used to move `updated_at` on.
- `test_persistence.py` runs `seed.main()` in-process for the two seed tests that used a subprocess, which took about 2 seconds each (risk 9).
- The frontend's search types come from the generated schema (`SearchResults` and friends in `api/types.ts`), and `api/search.ts` holds `useSearch`.
- The search box is a `type="text"` combobox, so the tables' own search fields stay the page's only `searchbox`.
- Signing out uses supabase-js's default, which ends every session of that user, as Supabase does; the stand-in does the same. So the end-to-end tests that sign out sign in with their own session first.
- `e2e/organizations.spec.ts` adds its paging records through `apiSend`, which now sends a token.
- `render.yaml` runs `uv sync --frozen && npm ci && npm run build`, assuming Render's Python runtime has uv, which is a check on the first deploy (risk 11).
- The one-off "frame was detached" failure of a layout test, the first time Vite saw the user menu's new imports, is Vite re-bundling dependencies and reloading the page; it didn't come back on the next runs.
- After the `ui-check` agent's run: the search box covered the section tabs from about 1300 px down to 1024 px, and the results panel ran off the window below about 1150 px. The top bar now tightens and narrows the search box to 220 px below 1360 px, shows only icons below 1280 px, and hides the wordmark below 1024 px; the panel is right-aligned under the box and never wider than the window (D5, D15). The search box has no spell check. `e2e/layout.spec.ts` now checks the top bar's parts never overlap or get cut off at each width where it changes, and the open panel stays in the window, which is what risk 12's check had missed.
- After the `reviewer` agent's run:
  - Turning off sign-ups in Supabase is a required step in STATUS.md's "Before you start", R25 and D14, because the backend accepts every account in the project.
  - `auth.py` splits the token check (`signed_in_user`, no database) from writing the `users` row (`current_user`), and the routers check the token, then the local date, then open the connection. So a refused token never uses a connection, and a bad `X-Local-Date` is marked by the middleware and refused with 422 (`local_date_is_valid` in `main.py`) only after the token check.
  - `SupabaseSigningKeys` sets PyJWT's cooldown explicitly: tokens naming unknown keys read the keys again at most every 30 seconds.
  - `vite.config.ts` stops a build that lacks `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY`.
  - R27 says signing out ends every session of that user, as built.
- After a check of the live Supabase database (row-level security was off on every table, though the Data API's roles had no access to any of them): migration `0003_row_level_security.py` turns row-level security on for every table on Postgres, with no policies, and does nothing on SQLite. It's the one migration with raw SQL, as D1 now says. `test_migrations.py` checks, from the SQL the migrations would run on Postgres, that every table they create has it, so a later migration can't leave a table out. Migration 0002's "Sample data" update now gives its columns a type, which it needs to be written out as SQL; nothing changes when it runs.
