# Spec: Accounts: sign-in, users and the user menu

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**14. Names.** A person is shown by their Supabase display name, or by their email when they have none, and the user menu's initials come from the same name. Sample data shows "Sample data" as its author. Records that were already in a database when sign-in was added are credited to "Sample data" too, so every record has an author. Stage-change entries record the person who made the move.

## Requirements

### Records

**R25 User**: a person who can sign in. People are added, changed and removed in Supabase's dashboard, never in Accountable. There's no sign-up page, and sign-ups are turned off in the Supabase project (D14). Accountable keeps its own copy of each person who has signed in: `id` (their Supabase user id), `name` (decision 14) and `email`, brought up to date from their sign-in token. One more user, "Sample data", is the author of the sample data (decision 14). A person removed in Supabase can no longer sign in, but their name stays on what they added.

### Business rules

**R26 Who added it**:
- Each organization, contact, deal and activity records who added it and who last changed it. Each stage-change entry records who made the move (R5).
- The person is always the one signed in, taken from their sign-in token by the backend, never from what the request says.
- Everyone can see, change and delete every record, whoever added it. There are no roles or permissions.

### Screens and behavior

**R27 Signing in and out**:
- Signed out, every page shows the sign-in screen (D13), at the page's own URL. After signing in, that page opens, so a link to a record still works.
- Signing in takes an email and a password, checked by Supabase Auth. A wrong email or password says so, without saying which was wrong.
- Signed out, every API route refuses (401). Signed in, everything works as it did before sign-in was added.
- The session lasts through a refresh and a restart, in that browser, until the user signs out. If the session ends or the backend refuses the token, the sign-in screen comes back, at the same URL.
- Signing out (R28) ends the user's session in every browser and on every device where they're signed in, as Supabase does by default, clears every record the page was holding, and shows the sign-in screen. If Supabase can't be reached, it ends the session in this browser only.

**R28 User menu**:
- A button on the right of the top bar shows the signed-in user's initials (decision 14) and opens the menu.
- The menu shows the user's name and email, then the theme choice, Light, Dark or System (R24), with a check by the current one, then "Sign out".
- It works with the keyboard and tells screen readers whose menu it is.

## Design

### D13 Sign-in screen and user menu

**Sign-in screen**:
- On the page background, a centered panel 400 px wide: the logo mark and wordmark, the title "Sign in", then Email and Password fields with labels above them, and a full-width Sea Green "Sign in" button. Enter signs in.
- While it's checking, the button says "Signing in" and is disabled. A wrong email or password shows "Email or password is wrong." in Raspberry below the fields. If Supabase can't be reached: "Couldn't reach the sign-in service. Check your connection and try again."
- Below the panel, in `--ink-muted`: "New here? Ask whoever runs Accountable to add you."
- No top bar and no sections are shown until the user is signed in.
- It follows the theme like every other page (R24).

**User menu** (Radix dropdown menu):
- The button is a 32 px circle in `--sea-mist` with the initials in `--on-bright`, 12 px semibold. Its accessible name is "Account menu for <name>".
- Initials are the first letter of the name's first word and of its last word, in capitals: "Priya Shah" is "PS". A name of one word, or an email, gives one letter.
- The menu is a panel in the panel color, right-aligned under the button, with `--float-ring` and the dialog shadow:
  - the name (semibold) and the email (`--ink-muted`, small)
  - a divider, then a small "Theme" heading and three radio items with Lucide icons: Light (`Sun`), Dark (`Moon`) and System (`Monitor`)
  - a divider, then "Sign out" with Lucide `LogOut`

### D14 Tokens and the current user

- The frontend signs in through `@supabase/supabase-js` with Supabase Auth's email and password sign-in. The browser holds only the publishable key, never a secret. supabase-js keeps the session in `localStorage` and refreshes the access token before it runs out.
- The frontend reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the environment (or `.env`) when Vite runs or builds. No API route serves them, because every API route needs a signed-in user. A build without either one stops with an error naming what's missing, rather than giving a page that can't start.
- Every request to `/api` carries `Authorization: Bearer <access token>`. A 401 from the backend shows the sign-in screen (R27).
- The backend checks the token on every request, in FastAPI dependencies (`backend/app/auth.py`) that every router uses. The token is checked before a database connection is opened, so a request without a good one never uses a connection:
  - its signature, against Supabase's public signing keys, read from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` the first time they're needed, kept in memory, and read again when a token names a key it doesn't have, at most once every 30 seconds
  - that it hasn't expired, that its audience is `authenticated` and that its issuer is `<SUPABASE_URL>/auth/v1`
  - Anything missing or wrong gets 401 `{"detail": "Sign in to continue"}`.
  - Only ES256 and RS256 are accepted, with 5 seconds' leeway on expiry for clock drift.
  - If the public signing keys can't be read (Supabase can't be reached, or `SUPABASE_URL` isn't set), the request gets 503, not 401, so a Supabase outage doesn't sign everyone out. The frontend shows its usual error for it.
- The user is the token's `sub`. Their name is `user_metadata.display_name`, or `email` when that's empty (decision 14). The backend writes the `users` row (D2) when it's new or when the name or email in the token has changed, and doesn't write otherwise.
- `GET /api/me` returns `{id, name, email}`, which the user menu shows.
- The project's Supabase JWT signing keys must be asymmetric (Supabase's "JWT signing keys"), so the backend needs no secret to check a token.
- The project must have sign-ups turned off (Authentication, Sign In / Providers, "Allow new users to sign up"). The backend accepts any token the project signs and keeps no list of its own of who may sign in, since Supabase's users are that list (R25). The publishable key is in the page, so with sign-ups on, anyone could make an account through Supabase's API and get full access.
- The tests sign in through a stand-in for Supabase Auth and never reach Supabase (decision 16, D12).
