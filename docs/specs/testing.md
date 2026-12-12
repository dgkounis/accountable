# Spec: Testing

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**16. How the tests sign in.** The end-to-end tests and ui-check have to sign in without anyone's real password and never touch Supabase, and CI has no secrets. So they sign in through a stand-in for Supabase Auth, `e2e/fake-auth.ts`, a small Node server on this computer. It knows one test user, with a made-up email and password, and answers the few Supabase Auth requests the app makes: signing in with a password, refreshing the token, signing out and its public signing keys. It makes a new signing key each time it starts. The app is pointed at it through `SUPABASE_URL`, like any Supabase project, so no code in the app knows it's being tested. The backend unit tests make their own keys and tokens in the test, with no server and no network.

## Design

### D12 Testing

- Every unit test, backend and frontend, old and new, finishes in under a second on the developer's computer, because CI runs on a much slower machine.
- **Backend (pytest)** tests every rule in R7 to R12 and the dashboard figures in R19:
  - probability on a stage change, with and without a hand-set probability
  - the close date on Won and Lost
  - stage-change entries being written, and editing or deleting one leaving the deal and the funnel unchanged
  - `furthest_stage` never going backwards
  - each delete rule, with the database enforcing the foreign keys
  - which entries each timeline includes, and their order
  - follow-ups counted as overdue and coming up, at the edges of the date ranges
  - funnel figures for a known set of deals
  - position renumbering after moves within a column and between columns
  - migrations building an empty database, and adding the author columns to a database that already has data (decision 14), and the saved OpenAPI description matching the backend
  - every table having row-level security on Postgres, checked from the SQL the migrations would run there, without connecting to a database (D1)
  - data surviving a restart, the sample data, and the Host check (R23)
  - the token check (D14): every API route refusing with no token, an expired token, a token signed with another key, a token signed with HS256, and a wrong audience or issuer, and accepting a good one; a token naming a new key reading the keys again, once, and tokens naming made-up keys not reading them again within 30 seconds; keys that can't be read giving 503; a refused token never opening a database connection
  - the user always taken from the token: a `created_by` or `by` sent in a request is ignored, and the `users` row is written when it's new or its name changes, and not otherwise
  - who added and last changed each organization, contact, deal and activity, and who made each stage change (R26)
  - names: the display name, or the email when there's none (decision 14)
  - search (D15): part of a name in any case, letters with accents, `%`, `_` and `\` matching themselves, the limit of 6, sorting by name, spaces trimmed, and an empty `q`; on SQLite, `lower` changing letters with accents
  - "today" from `X-Local-Date`: late deals, follow-ups, the dashboard and the close date on Won following it, no header falling back to the server's date, and a bad date refused, but with 401 when signed out (decision 10)
  - the database URL: the SQLite default, turning a Supabase URL into the psycopg form, and `seed` refusing a Postgres URL without `--confirm-postgres`, without connecting to it (decision 15)
  - serving the built frontend: a file, `index.html` for an app path, and a JSON 404 for an unknown `/api` path (D16)

  Each test uses a fresh temporary SQLite database. No test reads `.env` or reaches the network.
- **Frontend (Vitest)** tests:
  - the money and date formatting, and the chart axis steps
  - working out late deals and follow-up groups
  - each form's validation rules, and what the deal form sends on a stage change (decision 9)
  - the activity and timeline time handling (R17)
  - the delete dialog's wording for each kind of record
  - the tables' sort, search and page in the URL
  - the color tokens (`styles/tokens.test.ts`): every light token keeps its value, every dark text token meets the contrast rule in D4 on both the dark panel and the dark page, text on the Lost fill meets it in both modes, the dark block defines no token the light block lacks, and no file but `tokens.css` writes a color
  - the deal cards: what open and Won or Lost cards show, the late ring and tag, and close dates in Mono
  - the theme: choosing Light, Dark or System, saving the choice and picking up a saved one, and System following the device's setting when it changes
  - the user menu: initials from a name, a one-word name and an email, the name and email shown, the theme choice and Sign out
  - the sign-in screen: its errors, and a 401 from the API bringing it back
  - every API request sending the access token and the local date
  - the search box: grouping, the matching part in semibold, the limit of 5 with its "Search all" link, the empty state, and the keyboard
  - "Added by" and "Last changed by" on record pages, and who added each timeline and recent activity entry
- **End to end (Playwright, Chrome)**:
  - The tests start their own backend (port 8100), frontend (port 5174) and stand-in for Supabase Auth (port 8101, decision 16) on a temporary SQLite database, so they never touch your data, never reach Supabase, and can run while `npm run dev` is running. They set every setting themselves, so what's in `.env` makes no difference. The database is reset before each test file.
  - The tests sign in as the test user through the sign-in screen once, and reuse that session.
  - Each test fails if anything is written to the browser console as an error, or if the page asks for anything outside localhost.
  - The tests cover starting on the dashboard with sample data, adding, searching, sorting, editing and deleting in all three tables, the status filter, linked records on record pages, drag within and between columns surviving a refresh, the totals changing straight away, logging an activity and a follow-up and marking it done, the dashboard changing after a deal is won, the reset command, and every page from 1920 down to 768 px wide, including resizing a live page, the top bar's parts never overlapping or being cut off at each width where it changes, and the search results staying inside the window.
  - Signing in and out: signed out, every page shows the sign-in screen and every API route refuses; a wrong password is refused; signing in opens the page that was asked for; signing out comes back to the sign-in screen.
  - Who added it: a new record, activity and stage change show the test user's name, and the sample data shows "Sample data".
  - Search: finding an organization, a contact and a deal by part of a name in another case, opening one with the mouse and one with the keyboard, and the "Search all" link opening the searched table.
  - The theme: a fresh browser opens in light mode; choosing Dark in the user menu switches the page and its dialogs to dark; System follows the device's setting (emulated by Playwright), including a change while the page is open; the choice survives moving between pages, a reload, and signing out and in.
- Some things can only be checked by a person in a real browser, such as how each screen looks, or signing in against the real Supabase and the app on Render. Each change's plan lists the checks by hand it needs.
