# Spec: Tables and record pages

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Requirements

### Business rules

**R11 Deleting** (deleting always asks first, and the confirmation says which of these apply, with real counts):
- Deleting a deal deletes its activities and stage changes.
- Deleting a contact deletes the activities logged on them. The deals where they were the main contact are kept, with no main contact.
- Deleting an organization keeps its contacts and deals, which are left with no organization. Their activities are kept too.
- Deleting an activity or a stage-change entry deletes only that entry. It doesn't change the deal it belongs to.

### Screens and behavior

**R14 Tables** (Organizations, Contacts, Deals):
- A search box that matches as you type, ignoring upper and lower case (the fields searched are listed per table in D6).
- Click a column heading to sort by it, click again to reverse, with an arrow showing the sort order.
- 25 rows a page, a page control and a row count ("Showing 26 to 50 of 132").
- A "New ..." button at the top, and an actions menu on each row with Edit and Delete. Clicking a row opens the record.
- Searching, sorting and paging stay quick with 1,000 records. The table loads all the records once and does this work in the browser.
- The sort, search and page are kept in the URL, so they survive a refresh. An unknown sort column in the URL falls back to the default sort.

**R16 Record pages**:
- *Organization*: its details, its contacts, its deals (with stage and value), and the combined timeline (R12).
- *Contact*: their details, a link to their organization, their deals as main contact, the timeline, and a box for logging an activity.
- *Deal*: its details (with stage, probability, expected revenue and a late warning), links to its organization and main contact, the timeline, and a box for logging an activity.
- Every record page shows who added the record and when, and who last changed it and when (R26).
- Every record page has Edit and Delete. Delete shows the same confirmation as in the tables.

## Design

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

### D9 Record pages

The page has two columns.

**Left (5 of 12 columns):**
- A details panel with the record's name as the page title, its fields as label and value pairs, and Edit and Delete buttons. At the bottom of the panel, in small `--ink-muted` text: "Added by Priya Shah on 3 Dec" and "Last changed by Sam Lee on 5 Dec", with short dates (D4). The second line is left out while nobody has changed it since it was added. On deals, the stage chip, probability and expected revenue sit at the top, with a Raspberry "Late" banner inside the panel when the deal is late.
- Below it, panels of linked records as short lists that link to each record. An organization has Contacts and Deals. A contact has Organization and Deals. A deal has Organization and Main contact.

**Right (7 of 12 columns):**
- On contacts and deals, a "Log activity" box at the top. It has buttons to pick note, call or email, a description box, a date and time that defaults to now, and an optional "Follow up on" date. Saving adds the entry to the top of the timeline.
- Below it, the timeline (R12):
  - Each entry has an icon on a vertical line, the description, the time and who added it ("10:42 · Priya Shah"), and the record it belongs to if that's another record.
  - Follow-ups show a due-date chip and a Done checkbox.
  - An actions menu has Edit and Delete on every entry. For stage changes, Edit opens a small dialog with just the wording and the date and time.
  - Days are separated by small date headings ("Today", "Yesterday", "28 November").
