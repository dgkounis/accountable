# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does, and how it's built and looks. It's the authority for what the product is. Every change updates it in the same branch, so that once the change merges this file describes the product with that change in it. Each change also keeps its own intent and plan in `docs/changes/<branch name>/`. The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

- **Users:** one salesperson at a small business that sells software and services to other businesses, using Accountable on their own computer every day. No other systems are involved.
- **Sections:** a Dashboard (the landing page), Organizations, Contacts, Deals and a Pipeline board.
- **Records:** organizations, contacts, deals and activities, plus the stage-change entries the app writes by itself.
- **Running it:** one documented command starts it on Mac, Linux or Windows, and it needs no internet connection. Every change is kept, through a browser refresh and a restart. One documented command resets the data to the sample data.
- **Look:** light mode by default, with a dark mode one click away on every page, for a laptop or desktop screen, following the brand guidelines, which take priority over any general design guidance.

## Decisions

Points the requirements below depend on, and what was decided for each.

1. **Fonts and working offline.** The brand fonts come from Google Fonts, but the app has to work with no internet connection. The fonts are bundled with the app using the `@fontsource` packages, and never loaded from the Google Fonts website.
2. **Six stages, five brand colors.** The brand has five accent colors, in the order Sea Green, Marigold, Coral, Cerulean, Raspberry. The pipeline has six stages, and readers expect Won to be green and Lost to be muted. Raspberry is also the brand's alert color, which the app uses for late deals and overdue follow-ups. So New is Sea Mist (neutral), Qualified is Cerulean, Proposal is Marigold, Negotiation is Coral, Won is Sea Green and Lost is a muted Midnight. Raspberry is kept for alerts only. This breaks the brand's color order on purpose (see D4).
3. **What the funnel measures.** The funnel shows how much value reaches each stage. A deal at Negotiation has also passed through Qualified and Proposal, and a lost deal reached some stage before it was lost. Each deal counts in every stage up to the furthest stage it has ever reached. That's kept on the deal itself (`furthest_stage`), not worked out from timeline entries, because those entries can be deleted (decision 4). Lost deals count up to the furthest open stage they reached before being lost. The Lost stage itself is not a step in the funnel.
4. **Editing stage-change entries.** Stage-change entries can be edited and deleted like any other timeline entry. Only their wording and their date and time can be edited: the from and to stages are fixed, because they describe a move that happened. Editing or deleting an entry never changes the deal's stage, probability or close date. The funnel doesn't depend on these entries (decision 3).
5. **Won or Lost deals with no close date.** The close date is optional, but the revenue-won chart needs a date to put each won deal in a month. Moving a deal to Won or Lost sets the close date to today. After that, the deal form won't save a Won or Lost deal with an empty close date.
6. **Won and Lost columns grow forever.** On a six-column board, the Won and Lost columns would pile up every deal ever closed. Those two columns show only deals closed in the last 90 days, with a link to the Deals table for older ones. The four open columns always show every deal.
7. **Board width.** Six full-width columns don't fit comfortably on a laptop screen. Navigation runs across the top (design option B), so the board gets the full width. The four open columns share the space and are at least 210 px wide. Won and Lost are narrower columns (196 px) of compact cards. Everything fits from about 1400 px wide; below that, the board scrolls sideways.
8. **"One command" still needs some setup first.** `npm run dev` only works once Node, Python, uv and the npm packages are installed. Playwright also needs Google Chrome. `docs/STATUS.md` lists those prerequisites, plus a one-time `npm install`. After that, `npm run dev` starts everything and opens the browser on the dashboard.
9. **Hand-set probability while changing stage.** A probability set by hand is kept until the stage changes. If the stage and the probability change in the same save, the hand-set probability wins. If only the stage changes, the new stage's usual probability is used. The close date works the same way: one typed in the same save as a move to Won or Lost is kept, instead of becoming today.
10. **What "today" means.** Late deals, overdue follow-ups and close dates all depend on today's date. Today is the date on the computer the app runs on, which is right while the backend and browser run on the same machine. Times are stored in UTC (D2), so nothing stored has to change if the app is ever deployed, but "today" would then need to follow each user's time zone.
11. **Where the light or dark choice is kept.** R20 keeps every change in the database. The light or dark choice is the one exception: it's kept in the browser's `localStorage`, because it's a display preference, not business data, and because the page can then pick the mode before it draws, with no flash of light mode. The choice belongs to the browser, so a second browser starts in light mode. Once there are user accounts, it could move to each user's settings.
12. **The logo mark on black.** The logo mark is a Midnight square with a Sea Green square inside, and Midnight all but disappears on a black top bar (1.7:1). The brand has no dark version of the mark, so in dark mode the outer square is Sea Mist, the brand's ink on dark backgrounds, with the same Sea Green square inside.
13. **Links in each mode.** Links are `--cerulean-text` in both modes, never plain Cerulean, which is only 4.1:1 on white and on the dark page. That's `#0E7698` (5.2:1 on white) in light mode, as it was before dark mode, and the lighter `#58ADC9` in dark mode, so links pass the 4.5:1 rule in D4 in both.

## Part 1: Requirements

Requirement IDs (R1, R2, ...) are there so tests can name the requirement they check.

### Records

**R1 Organization**: a company we do business with. `name` (required, up to 200 characters), `website` (optional, must be a valid http or https address), `industry` (optional free text, with suggestions from the values already used), `notes` (optional, multi-line). An organization has many contacts and many deals.

**R2 Contact**: a person we deal with, including leads and customers. `name` (required), `email` (optional, valid format), `phone` (optional free text), `job_title` (optional), `organization` (optional), `status` (required; one of `lead`, `qualified`, `customer`; new contacts start as `lead`). A lead is a contact with the lead status, so there's no separate list of leads.

**R3 Deal**: a potential sale. `name` (required), `organization` (optional), `main contact` (optional; any contact can be picked, and the picker shows that organization's contacts first), `stage` (required; one of New, Qualified, Proposal, Negotiation, Won, Lost), `value` (required, whole US dollars, 0 or more), `probability` (whole percent from 0 to 100; defaults to the stage's usual probability), `close date` (the expected or actual close date; optional while the deal is open, required once it's Won or Lost; see decision 5), and `position` (its place in its pipeline column, not shown in forms).

**R4 Activity**: something that happened, or needs to happen, with a contact or deal. `type` (required; note, call or email), linked to exactly one contact or exactly one deal, `description` (required, multi-line), `occurred at` (date and time, defaults to now), `follow-up date` (optional), `done` (true or false; only matters when there is a follow-up date).

**R5 Stage change**: a timeline entry recording a deal's move: `deal`, `from stage` (empty for the deal's first stage), `to stage`, `description` (defaults to text such as "Moved from Proposal to Negotiation", or "Created at New" for the first stage), `changed at`. One is written when a deal is created and one every time its stage changes, however the change was made. Its description and `changed at` can be edited, and it can be deleted (decision 4).

**R5a Furthest stage**: each deal keeps `furthest_stage`, the furthest open stage it has reached (Won counts as the furthest of all). It's updated every time the stage changes and never goes backwards. The funnel uses it (decision 3).

**R6 Usual probabilities**: New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100%, Lost 0%. Open stages are New to Negotiation. Closed stages are Won and Lost. The stages are fixed.

### Business rules

**R7 Changing stage** (on the board, in the deal form or anywhere else):
- A stage-change entry such as "Moved from Proposal to Negotiation" is written (R5).
- The probability becomes the new stage's usual probability, unless the same save also changed the probability by hand (decision 9).
- On a move to Won or Lost, the close date becomes today, unless the same save also set the close date by hand (decision 9). It can still be edited afterwards.
- On a move from Won or Lost back to an open stage, the close date is left as it was and becomes the expected close date again.
- A deal whose stage changes in the form, without being dragged, goes to the top of its new column.

**R8 Late deal**: a deal in an open stage whose close date is before today. Deals with no close date are never late.

**R9 Expected revenue**: value times probability, added up over open deals only.

**R10 Follow-ups**: a follow-up is an activity that has a follow-up date and isn't done. It's *overdue* if the follow-up date is before today, and *coming up* if it's due today or within the next 7 days. Follow-ups due later than that appear only in timelines. Marking a follow-up done removes it from the dashboard at once.

**R11 Deleting** (deleting always asks first, and the confirmation says which of these apply, with real counts):
- Deleting a deal deletes its activities and stage changes.
- Deleting a contact deletes the activities logged on them. The deals where they were the main contact are kept, with no main contact.
- Deleting an organization keeps its contacts and deals, which are left with no organization. Their activities are kept too.
- Deleting an activity or a stage-change entry deletes only that entry. It doesn't change the deal it belongs to.

**R12 Timelines** (always newest first, by `occurred at` or `changed at`):
- A deal's timeline shows its activities and its stage changes.
- A contact's timeline shows activities logged on the contact, plus the activities and stage changes of the deals where they're the main contact. This is worked out each time it's shown, so changing a deal's main contact moves those entries to the new contact.
- An organization's timeline shows everything on its contacts' and deals' timelines, with no duplicates.
- Each entry says which contact or deal it belongs to whenever that isn't the record being viewed.

### Screens and behavior

**R13 Navigation**: a bar across the top with Dashboard, Pipeline, Deals, Contacts and Organizations. The app opens on the Dashboard. Every record has its own URL, so a refresh or the browser's back button keeps you where you were.

**R14 Tables** (Organizations, Contacts, Deals):
- A search box that matches as you type, ignoring upper and lower case (the fields searched are listed per table in D6).
- Click a column heading to sort by it, click again to reverse, with an arrow showing the sort order.
- 25 rows a page, a page control and a row count ("Showing 26 to 50 of 132").
- A "New ..." button at the top, and an actions menu on each row with Edit and Delete. Clicking a row opens the record.
- Searching, sorting and paging stay quick with 1,000 records. The table loads all the records once and does this work in the browser.
- The sort, search and page are kept in the URL, so they survive a refresh. An unknown sort column in the URL falls back to the default sort.

**R15 Contacts filter**: a status filter (All, Leads, Qualified, Customers), each with a count. It works together with search.

**R16 Record pages**:
- *Organization*: its details, its contacts, its deals (with stage and value), and the combined timeline (R12).
- *Contact*: their details, a link to their organization, their deals as main contact, the timeline, and a box for logging an activity.
- *Deal*: its details (with stage, probability, expected revenue and a late warning), links to its organization and main contact, the timeline, and a box for logging an activity.
- Every record page has Edit and Delete. Delete shows the same confirmation as in the tables.

**R17 Logging activities**: from a contact or a deal page, pick a type, write a description, optionally change the date and time, and optionally add a follow-up date. Until the user changes it, the date and time keep up with the clock, and the time of saving is what's stored. Each activity in a timeline has Edit, Delete and, if it has a follow-up, a Done checkbox. Stage-change entries have Edit (wording and date and time only) and Delete. An edit sends the date and time only if it was changed, so editing the wording never moves an entry in the timeline.

**R18 Pipeline board**:
- Six columns in stage order. Each column header shows its stage, how many deals it has, its total value and, for open stages, its expected revenue. The Won and Lost columns show total value only and are limited to the last 90 days (decision 6).
- Above the board: the total value and expected revenue of all open deals.
- Dragging a card to any place in any column moves it there. Within a column, the card stays exactly where it was dropped, and keeps that place after a refresh.
- When a card moves, every total updates straight away, and the change is then saved. If saving fails, the card goes back to where it was and a message explains what happened.
- Each column has an "Add deal" button that opens the new-deal form with the stage filled in. The new deal goes to the top of that column.
- A card shows the deal name, organization, value, probability and close date. Late deals have a Raspberry "Late" tag and their close date in Raspberry. Clicking a card opens the deal.
- Cards can also be moved with the keyboard (dnd-kit's keyboard sensor): Space picks up the focused card, the arrow keys move it, Space or Enter drops it and Escape cancels. Enter on a card that isn't being moved opens the deal.

**R19 Dashboard**: see D7 for the layout. The figures are:
- Open pipeline (total value of open deals), expected revenue (R9), revenue won in the last 12 months, and win rate in the last 12 months (won deals divided by won plus lost deals, by close date).
- Revenue won per month for 12 months, ending with the current month (line chart).
- Deals won per month for the same 12 months (bar chart).
- The funnel: value reaching each stage from New to Won (decision 3).
- Open pipeline by stage: value and expected revenue for each open stage.
- Follow-ups: overdue ones first (oldest first), then those coming up (soonest first), each with a Done checkbox and a link to its contact or deal.
- Recent activity: the latest 6 timeline entries from across the app, stage changes included.
- Every figure is recalculated from the database each time the dashboard is opened, and again after any change made from the dashboard.

**R20 Keeping data**: every change is saved to the SQLite database as soon as it's made. Nothing is kept only in the browser, apart from the light or dark choice (R24, decision 11).

**R21 Commands** (npm scripts at the repo root):
- `npm run dev` starts the backend and the frontend together and opens the dashboard in the browser.
- `npm run seed` empties every table and refills it with fresh sample data. It doesn't delete the database file, because Windows won't delete a file the running app has open. It brings the database up to date first if it's new.
- `npm test` runs every test (backend, frontend and end to end), runs all three even if one fails, and fails if any test fails. `npm run test:backend`, `npm run test:frontend` and `npm run test:e2e` run one suite each.
- `npm run load:many`, with `npm run dev` running, adds 100 organizations, 1,000 contacts and 1,000 deals through the API, to try the tables at scale. `npm run seed` takes them away again.
- `npm run api:types` regenerates the frontend's API types after the backend's API changes (D3).

**R22 Sample data**: see D10.

**R23 Local only**: the backend answers only requests addressed to `localhost` or `127.0.0.1`, so a web page using DNS rebinding can't read the data. `ACCOUNTABLE_ALLOWED_HOSTS` (comma-separated) replaces that list, for running it under another name.

**R24 Dark mode**:
- A "Dark mode" toggle button in the top bar, on every page (D5). It shows a moon in light mode and a sun in dark mode, and tells screen readers whether it's on.
- The app opens in light mode until the toggle is used. After that it opens in the last mode chosen, through a refresh and a restart, in that browser (decision 11). It doesn't follow the device's own dark mode setting.
- The mode is applied before the page draws, so a refresh in dark mode never flashes light first.
- Every section, panel, table, chart, dialog, menu, toast and form control follows the mode, including the browser's own date pickers and scrollbars.
- Switching mode changes only colors: layout, wording and data stay the same, and light mode looks exactly as it did before dark mode was added, apart from the toggle.

### Not in the product

Sign-in, user accounts or several users; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; making it available beyond the computer it runs on.

## Part 2: Design

The design is option B, "Command bar": see `docs/mockups/option-b.html` and its two screenshots. Options A and C stay in `docs/mockups/` for reference only. Where the mockup and this spec differ, this spec wins.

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

### D2 Data model

```
organizations   id, name, website, industry, notes, created_at, updated_at
contacts        id, name, email, phone, job_title, status,
                organization_id -> organizations.id  ON DELETE SET NULL,
                created_at, updated_at
deals           id, name, stage, furthest_stage, value_cents, probability, close_date, position,
                organization_id -> organizations.id  ON DELETE SET NULL,
                contact_id      -> contacts.id       ON DELETE SET NULL,
                created_at, updated_at
activities      id, type, description, occurred_at, follow_up_date, done,
                contact_id -> contacts.id  ON DELETE CASCADE,
                deal_id    -> deals.id     ON DELETE CASCADE,
                CHECK (exactly one of contact_id, deal_id is set),
                created_at, updated_at
stage_changes   id, from_stage, to_stage, description, changed_at,
                deal_id -> deals.id  ON DELETE CASCADE
```

- `value_cents` is the deal's value in US cents, as a whole number. The API and the screens use whole dollars (R3), and the backend converts on the way in and out. Storing cents means invoices in a later ERP won't need existing data converted.
- `probability` is a whole number from 0 to 100.
- `close_date` and `follow_up_date` are `Date` columns (no time).
- `occurred_at`, `changed_at`, `created_at` and `updated_at` are timezone-aware `DateTime` columns, always stored in UTC. SQLite has no time zone type, so a small SQLAlchemy column type in `db.py` stores UTC and marks values as UTC when reading them back. The API sends and receives ISO 8601 with a UTC offset. The browser shows times in local time, and converts a time typed into a form to UTC before sending it.
- `stage`, `status` and `type` are text fields, checked against their allowed values.
- `position` is a whole number, counted within a stage, starting at 0 for the top card. A move renumbers the cards in the columns it affects. That's simple and quick at this size (1,000 deals or fewer).
- There are indexes on every foreign key, on `deals(stage, position)` and on `activities(follow_up_date, done)`.

### D3 API

All responses are JSON under `/api`. Validation errors come back as 422 with an error for each field, and the form shows each error under its field.

| Method and path | Purpose |
|---|---|
| `GET /api/meta` | Stages (order, label, usual probability, open or closed), contact statuses, activity types |
| `GET /api/organizations` | All organizations, each with `contact_count`, `open_deal_count` and `open_value` |
| `POST /api/organizations` | Create an organization |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PATCH /api/organizations/{id}` | Update an organization |
| `DELETE /api/organizations/{id}` | Delete an organization (R11) |
| `GET /api/organizations/{id}/delete-impact` | `{contacts: n, deals: n}` for the confirmation |
| `GET /api/organizations/{id}/timeline` | Combined timeline (R12) |
| `GET /api/contacts` | All contacts, each with the organization's name |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts/{id}` | Same pattern; `GET` includes their organization and their deals |
| `GET /api/contacts/{id}/delete-impact` | `{activities: n, deals: n}` |
| `GET /api/contacts/{id}/timeline` | Contact timeline (R12) |
| `GET /api/deals` | All deals, each with organization and contact names, `expected_revenue` and `is_late` |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals/{id}` | Same pattern. `POST` and `PATCH` apply R7. A `probability` or `close_date` sent in the same request as a new `stage` counts as set by hand and is kept (decision 9), so the deal form sends them only when they were typed |
| `GET /api/deals/{id}/delete-impact` | `{activities: n}` |
| `GET /api/deals/{id}/timeline` | Deal timeline |
| `POST /api/deals/{id}/move` | `{stage, index}`. Puts the deal at `index` in `stage`, applies R7 if the stage changed, and returns the deal |
| `POST /api/activities` | Create an activity (`contact_id` or `deal_id`) |
| `PATCH /api/activities/{id}` | Edit an activity, including `done` |
| `DELETE /api/activities/{id}` | Delete an activity |
| `PATCH /api/stage-changes/{id}` | Edit a stage-change entry's `description` or `changed_at` |
| `DELETE /api/stage-changes/{id}` | Delete a stage-change entry |
| `GET /api/dashboard` | Every figure in R19, as one response |

- The pipeline board reads `GET /api/deals` and groups the deals by stage in the browser. The Won and Lost columns are filtered to the last 90 days in the browser too.
- Every timeline entry has the same shape: `{kind: "activity" | "stage_change", id, at, type?, description?, follow_up_date?, done?, from_stage?, to_stage?, contact: {id, name}?, deal: {id, name}?}`.
- The business rules (R7 to R12) live in one backend module (`backend/app/rules.py`) with no web code in it, so pytest can test them directly.
- Each router holds its own SQLAlchemy Core statements, including its delete-impact counts. The timelines, which three routers share, are built in `backend/app/timeline.py`. The dashboard's queries live in its router.
- The frontend's API types are generated, not written by hand. `npm run api:types` saves the backend's OpenAPI description to `frontend/src/api/openapi.json`, then `openapi-typescript` turns it into `frontend/src/api/schema.d.ts`. A backend test fails if the saved description no longer matches the backend, so the types can't drift.

### D4 Brand system

**Color tokens** (CSS custom properties in `frontend/src/styles/tokens.css`). Light mode is the `:root` block. Dark mode is a `:root[data-theme="dark"]` block that redefines the same tokens, following the brand's dark surfaces: a `#04232E` page, black panels and cards, and Sea Mist ink. Colors are written only in `tokens.css`. Every other stylesheet, component and chart uses the tokens, so switching mode is one attribute on `<html>`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, tables, dialogs, menus, tooltips |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | All text, icons |
| `--ink-muted` | Midnight at 65% | Sea Mist at 65% | Secondary text, column headings |
| `--ink-faint` | Midnight at 10% | Sea Mist at 10% | Kept from before dark mode; nothing uses it today |
| `--ink-line` | Midnight at 8% | Sea Mist at 12% | Dividers inside panels, table row lines, chart grid lines |
| `--sea-green` | `#06D6A0` | same | Primary buttons, active nav, Won, revenue series |
| `--sea-green-text` | `#03805F` | `#51E2BD` | Sea Green as text |
| `--marigold` | `#FFC145` | same | Proposal, secondary series |
| `--marigold-text` | `#8C5E00` | `#FFD47D` | Marigold as text |
| `--coral` | `#F78C6B` | same | Negotiation, tertiary series |
| `--coral-text` | `#B04A2A` | `#F9A389` | Coral as text |
| `--cerulean` | `#118AB2` | same | Qualified, info, focus rings |
| `--cerulean-text` | `#0E7698` | `#58ADC9` | Cerulean as text, links (decision 13) |
| `--raspberry` | `#EF476F` | same | Late deals, overdue follow-ups, delete buttons |
| `--raspberry-text` | `#C42A50` | `#F37593` | Raspberry as text |
| `--sea-mist` | `#CDD8DB` | same | New stage, neutral chips |
| `--lost` | Midnight at 35% | `#4B6E7A` | Lost stage fill |
| `--lost-text` | `#4B6E7A` | `#A8BAC0` | Lost stage as text |
| `--on-bright` | Midnight | same | Text and icons on Sea Green, Marigold, Coral and Sea Mist fills, in both modes |
| `--on-strong` | `#FFFFFF` | same | Text on Cerulean and Raspberry fills, in both modes |
| `--on-lost` | `--on-bright` (Midnight) | `--on-strong` (white) | Text on the Lost fill, which is light in light mode and dark in dark mode |
| `--mark` | Midnight | Sea Mist | The logo mark's outer square (decision 12) |
| `--shadow` | Midnight | `#000000` | Shadow color: the dragged card's lift, dialogs, tooltips |
| `--overlay` | Midnight at 35% | black at 60% | Behind dialogs |
| `--float-ring` | none (transparent) | Sea Mist at 16% | A 1 px edge round dialogs, menus, tooltips and a dragged card, which a black shadow can't lift off a black panel |
| `--select-arrow` | Midnight chevron | Sea Mist chevron | The arrow drawn in drop-down fields (an SVG image, so it can't use `--ink`) |
| `--stage-new` ... `--stage-lost` | see Stage colors | same | One per stage, pointing at the colors below |
| `--status-lead`, `--status-qualified`, `--status-customer` | see Status colors | same | One per contact status, pointing at the colors below |

- The dark `-text` versions are the brand colors lightened, as the brand asks for text on dark backgrounds.
- Sea Green, Marigold and Coral fill shapes with Midnight text on top (`--on-bright`), in both modes. Cerulean and Raspberry fill shapes with white text on top (`--on-strong`). The Lost fill takes `--on-lost`, Midnight in light mode and white in dark mode, so its text passes 4.5:1 in both.
- Text and small marks in those colors use the `-text` versions. Each has at least 4.5:1 contrast on white in light mode, and on both black and the `#04232E` page in dark mode. `--ink` and `--ink-muted` meet the same rule in both modes.
- Chips and badges use the color at 18% opacity behind its `-text` version, for a soft look that's easy to read. Tints are mixed into the panel color, so in dark mode they're dark tints. Raspberry alerts use solid Raspberry with white text, so they stand out.
- Gradients are used once at most: a faint fill under the revenue line. Everything else is flat.

**Stage colors** (decision 2): New `--sea-mist`, Qualified `--cerulean`, Proposal `--marigold`, Negotiation `--coral`, Won `--sea-green`, Lost `--lost`. Every chart labels each stage by name, so no stage is told apart by color alone. **Status colors**: Lead `--marigold`, Qualified `--cerulean`, Customer `--sea-green`. **Activity types**: note, call and email are told apart by icon (Lucide `StickyNote`, `Phone`, `Mail`), not color. Stage changes use `ArrowRight` in `--ink`.

**Type**:
- Instrument Sans for everything: page titles 28/36 semibold, panel titles 16/24 semibold, body 14/20 regular, small 12/16 medium.
- Instrument Serif in exactly one place: the line under the dashboard's "Sales overview" title (D7), at 20 px italic.
- JetBrains Mono with tabular figures for every number that is data: money, percentages, counts, dates in tables and cards, and KPI figures (32 px). The figures then line up in columns. Column headings are text, so they stay Instrument Sans, even over a Mono column.
- Short dates leave out the year when it's the current year ("22 Dec") and show it otherwise ("1 Apr 2027").

**Shape and space**:
- Panels and cards are rounded (16 px for panels, 12 px for cards, 10 px for buttons and inputs), in the panel color (white, or black in dark mode) on the page background, with no outline and no shadow except a soft lift while a card is being dragged.
- No border down one side of a panel, and no line across the top of the page.
- 4 px spacing grid, 24 px gutters, 32 px page padding.

**Money**:
- Always shown with its currency: `$48,000` in tables, cards and forms, with "USD" in field labels ("Value (USD)") and in KPI captions.
- On chart axes, short form such as `$48k` or `$1.2M`.
- Formatted with `Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 0})`.

**Tone**:
- Plain labels such as "New deal", "Log activity", "Mark done" and "Delete organization". Sentence case, no exclamation marks.
- Empty states say what to do next: "No deals here yet. Add one to start tracking it."

### D5 Layout

- A top bar: a rounded panel 20 px from the top of the page. On the left, the logo mark (a `--mark` rounded square with a small Sea Green square inside) and the wordmark "Accountable" in Instrument Sans bold. Next to it, the five sections as tabs with Lucide icons; the active tab is a Sea Green pill with Midnight text. On the right, the "Dark mode" toggle (R24), an icon button with Lucide `Moon` or `Sun`, then a "New deal" button that works from any page.
- Below it, the content area: a page title and the page's own actions on one row, then panels.
- Designed for 1280 to 1920 px wide, with 32 px page padding (easing down to 16 px in narrow windows). Every page fills the window's width. Narrower windows rearrange instead of scrolling sideways: the dashboard goes to two columns below 1200 px and one below 760 px, record pages stack below 1024 px, the top bar shows only icons below 1024 px, and tables and the Pipeline board scroll sideways inside their own box (decision 7).
- Add and edit forms open as centered dialogs, 560 px wide, with labels above fields and errors in Raspberry below them. Enter saves and Escape cancels. A save shows a short toast ("Deal saved"), in Sonner's light or dark look to match the mode.
- Delete confirmations are small dialogs. The title is "Delete <name>?", the body lists what happens to linked records (R11) with counts, and there are two buttons: Cancel (the default) and a Raspberry "Delete" button.
  - Example: "Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone."
  - Example: "This also deletes 6 activities logged on Priya Shah. The 2 deals where Priya Shah is the main contact will be kept, with no main contact."
- Every page has empty, loading and error states.

### D6 Tables

The tables are built with TanStack Table, inside a panel. Each has a search box and filters on a row above the table, sticky column headings, and 52 px rows. Number columns are right-aligned and use JetBrains Mono.

| Table | Columns (default sort first) | Search covers |
|---|---|---|
| Organizations | Name (A to Z), Industry, Website, Contacts, Open deals, Open value | name, industry, website |
| Contacts | Name (A to Z), Status, Organization, Job title, Email, Phone | name, email, phone, job title, organization |
| Deals | Close date (soonest first, deals with no date last), Name, Stage, Organization, Main contact, Value, Probability, Expected revenue | name, organization, main contact, stage |

- On the Deals table, a late deal's close date is shown in Raspberry with a "Late" tag (R8).
- Contacts has the status filter as a set of buttons (All 50, Leads 18, Qualified 14, Customers 18), next to the search box.
- An empty search result says "No matches for 'acme'" and has a button to clear the search.

### D7 Dashboard

The layout from top to bottom, in a 12-column grid with 20 px gaps:

1. **Heading**: today's date in small capitals ("THURSDAY 3 DECEMBER"), the title "Sales overview", and a line under it in Instrument Serif that sums up the pipeline in words, worked out from the data: "Twenty open deals, four of them running late." If no deals are late, the second half is left out.
2. **Left column (8 columns)**, two panels stacked:
   - **Revenue won.** Across the top, three figures side by side: Revenue won (last 12 months), Deals won and Win rate. Each has a 30 px Mono figure and a line comparing it with the 12 months before, in Sea Green text ("+18% on the previous 12 months"). Below them, a Recharts line chart of revenue won per month, in Sea Green with a faint fill below it, a dot on each month, and a tooltip with the month, revenue and number of deals.
   - **Open pipeline.** The title and "20 open deals by stage" on the left, and total value and expected revenue as two 24 px Mono figures on the right. Below them, one bar split into a segment for each open stage, its width showing that stage's value, labeled inside with the stage name and short value ("Qualified · $339k"), with 2 px gaps between segments. Below that, a table with one row for each open stage: Stage, Deals, Usual probability, Value, Expected revenue.
3. **Right column (4 columns): Follow-ups**, as tall as the left column.
   - An Overdue group, with a Raspberry count badge, showing the 4 most overdue. Each row is on a light Raspberry tint, with the due date in dark Raspberry ("9 days overdue").
   - A Coming up group, with a neutral count badge, showing the next 4.
   - Each row has a Done checkbox, the description, a type icon and a link to its contact or deal, and the due date ("Due today", "Due tomorrow", "Due Mon 7 Dec").
   - A "View all 12 follow-ups" link at the bottom opens the full list in a dialog.
   - If there are none: "Nothing due this week."
4. **Bottom row**, three panels the same height:
   - The funnel and Deals won charts are 300 px tall, so they fill the row the 6 recent activity entries set, with no empty space at the bottom.
   - **Sales funnel (5 columns):** a vertical bar for each stage from New to Won, in its stage color, with its short value above it and its name and deal count below it. Each pair of bars is joined by a faint shaded shape, labeled with the percentage carried on to the next stage.
   - **Deals won (3 columns):** a Recharts bar chart of deals won per month, with Sea Green bars.
   - **Recent activity (4 columns):** the latest 6 timeline entries, each with an icon (Sea Green tint for stage changes), the text, then a link to its record and how long ago ("Compliance reporting suite · 2 h ago").

All charts use the brand colors and fonts. Axis text is Instrument Sans 12 px in `--ink-muted`, with faint grid lines and no chart outline. Tooltips are rounded cards in the panel color. Chart colors come from the tokens too, so the charts follow the mode.

### D8 Pipeline board

- Under the page title, a summary panel: open pipeline and expected revenue as two 24 px Mono figures, then the same bar split by open stage as on the dashboard, filling the rest of the row. The bar changes as soon as a card moves.
- The board sits on the page background, with no panel behind the columns: four open columns sharing the width, then narrower Won and Lost columns (decision 7).
- Each column starts with a header panel: a stage color square, the stage name, the deal count in a small pill, then the column's value and, for open stages, "Exp." and its expected revenue (R18). Won and Lost say "Last 90 days" instead.
- Open-stage cards are in the panel color, 12 px rounded, showing:
  - deal name (semibold, two lines at most), with its short value on the right in Mono ("$74k")
  - organization and main contact (muted, one line)
  - a thin probability bar in the stage color, the probability, and the close date
- A late card has a 2 px Raspberry ring, its close date in dark Raspberry, and a Raspberry "Late" tag. This ring is the one exception to "no outlines", because a late deal has to stand out.
- Won and Lost cards are compact: deal name, full value and close date.
- Under the cards in each open column, a dashed "Add deal" button. Under Won and Lost, the "Older deals in the Deals table" link.
- While dragging, the card lifts with a soft shadow and a placeholder gap shows where it will land. Drop targets cover the whole column height, so a card can be dropped below the last card or into an empty column.
- Moves update the screen first and then save, through TanStack Query (R18). A failed save puts the card back and shows a toast: "Couldn't move the deal. Try again."

### D9 Record pages

The page has two columns.

**Left (5 of 12 columns):**
- A details panel with the record's name as the page title, its fields as label and value pairs, and Edit and Delete buttons. On deals, the stage chip, probability and expected revenue sit at the top, with a Raspberry "Late" banner inside the panel when the deal is late.
- Below it, panels of linked records as short lists that link to each record. An organization has Contacts and Deals. A contact has Organization and Deals. A deal has Organization and Main contact.

**Right (7 of 12 columns):**
- On contacts and deals, a "Log activity" box at the top. It has buttons to pick note, call or email, a description box, a date and time that defaults to now, and an optional "Follow up on" date. Saving adds the entry to the top of the timeline.
- Below it, the timeline (R12):
  - Each entry has an icon on a vertical line, the description, the time, and the record it belongs to if that's another record.
  - Follow-ups show a due-date chip and a Done checkbox.
  - An actions menu has Edit and Delete on every entry. For stage changes, Edit opens a small dialog with just the wording and the date and time.
  - Days are separated by small date headings ("Today", "Yesterday", "28 November").

### D10 Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. It's for a salesperson selling software and services to other businesses.

- The sample data is built by `backend/app/seed.py` with a fixed random seed, so it's the same every time. All its dates are relative to the day it's generated, so it never looks out of date.
- About 15 organizations in B2B software and services sectors: logistics, healthcare, retail, financial services, manufacturing, education, hospitality and others. Each has a believable name and website (with `.example` domains, so no real company is used).
- About 50 contacts, spread across organizations with 1 to 6 each, plus 2 with no organization: roughly 18 leads, 14 qualified and 18 customers. Names come from a range of backgrounds.
- About 40 deals, named after the service sold ("Fleet tracking rollout", "Data platform migration"), worth $5,000 to $150,000:
  - about 14 won and 6 lost, spread across the past 12 months
  - about 20 open, spread over all four open stages
  - close dates mostly in the next 4 months, with 4 open deals already late
- Stage history: each deal has a believable series of stage changes, so the timelines look real. Each deal's `furthest_stage` matches its history.
- About 120 activities on contacts and deals, mostly over the past 6 months:
  - about 6 follow-ups overdue
  - about 6 coming up in the next 7 days
  - a few further out
  - several done
- Because the won and lost deals are spread over the past 12 months, the dashboard's comparison with the 12 months before shows a large rise. That's correct for the data.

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

### D12 Testing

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
  - migrations building an empty database, and the saved OpenAPI description matching the backend
  - data surviving a restart, the sample data, and the Host check (R23)

  Each test uses a fresh temporary database.
- **Frontend (Vitest)** tests:
  - the money and date formatting, and the chart axis steps
  - working out late deals and follow-up groups
  - each form's validation rules, and what the deal form sends on a stage change (decision 9)
  - the activity and timeline time handling (R17)
  - the delete dialog's wording for each kind of record
  - the tables' sort, search and page in the URL
  - the color tokens (`styles/tokens.test.ts`): every light token keeps its value, every dark text token meets the contrast rule in D4 on both the dark panel and the dark page, text on the Lost fill meets it in both modes, the dark block defines no token the light block lacks, and no file but `tokens.css` writes a color
  - the deal cards: what open and Won or Lost cards show, the late ring and tag, and close dates in Mono
  - the dark mode toggle: it switches the mode, saves the choice and picks up a saved choice
- **End to end (Playwright, Chrome)**:
  - The tests start their own backend (port 8100) and frontend (port 5174) on a temporary database, so they never touch your data and can run while `npm run dev` is running. The database is reset before each test file.
  - Each test fails if anything is written to the browser console as an error, or if the page asks for anything outside localhost.
  - The tests cover starting on the dashboard with sample data, adding, searching, sorting, editing and deleting in all three tables, the status filter, linked records on record pages, drag within and between columns surviving a refresh, the totals changing straight away, logging an activity and a follow-up and marking it done, the dashboard changing after a deal is won, the reset command, every page from 1920 down to 768 px wide, including resizing a live page, and dark mode: a fresh browser opens in light mode, the toggle switches the page and its dialogs to dark, and the choice survives moving between pages and a reload.
- Some things can only be checked by a person in a real browser, such as how each screen looks. Each change's plan lists the checks by hand it needs.
