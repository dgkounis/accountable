# Spec: Testing

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Design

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
