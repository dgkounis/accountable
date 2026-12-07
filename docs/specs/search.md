# Spec: Search

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Requirements

### Screens and behavior

**R29 Search**:
- A search box in the top bar, on every page, finds any organization, contact or deal by part of its name, ignoring upper and lower case.
- Results show as you type, grouped into Organizations, Contacts and Deals, up to 5 of each. Choosing one opens its record.
- Each group with more matches than it shows has a link to that table, searched for the same text (R14).
- It matches the same way on SQLite and Postgres, including letters with accents.
- It works with the keyboard: `/` anywhere outside a field moves to the box, the arrow keys move through the results, Enter opens one and Escape closes them.

## Design

### D15 Search

**Box and results**:
- The box sits in the top bar between the section tabs and the "New deal" button (D5), 280 px wide (narrower in smaller windows, D5), with a Lucide `Search` icon and the placeholder "Search", and no spell check. Its accessible name is "Search organizations, contacts and deals".
- The results open in a panel under the box, right-aligned with it, 420 px wide (never wider than the window less 32 px, so it stays on screen), in the panel color with `--float-ring` and the dialog shadow. They follow the combobox pattern, so screen readers announce each result.
- Each group has a small heading with its icon (Lucide `Building2`, `User`, `Handshake`) and up to 5 rows:
  - an organization shows its name and industry
  - a contact shows their name and organization
  - a deal shows its name, organization and stage chip
- The part of each name that matches is semibold. Secondary text is `--ink-muted`.
- Under a group with more than 5 matches: "Search all contacts for 'acme'", which opens `/contacts?q=acme`. That table searches more fields (D6), so it shows at least the same records.
- No matches: "No matches for 'acme'". An empty box closes the panel.
- Results update as you type, through TanStack Query, keeping the last results on screen until the new ones arrive.

**Backend**:
- `GET /api/search?q=<text>` (D3) returns `{organizations, contacts, deals}`: up to 6 of each, so the page knows whether there are more than 5, each sorted by name. Leading and trailing spaces are ignored, and an empty `q` returns three empty lists.
- It matches `lower(name) LIKE lower('%text%')`, with `%`, `_` and the escape character in the text escaped, so they match themselves.
- SQLite's built-in `lower` changes only A to Z, while Postgres also changes letters with accents. So on SQLite only, each connection replaces `lower` with Python's, as it also turns on foreign keys (D1). Then "zoë" finds "ZOË" on both.
- The queries live in `backend/app/routers/search.py`.
