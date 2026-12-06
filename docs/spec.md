# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does, and how it's built and looks. It's the authority for what the product is. This file is a short summary of the whole product with an index; the detail lives in one file per product area in `docs/specs/`, and together they are the spec. Every change updates the spec in the same branch, so that once the change merges these files describe the product with that change in it. Each change also keeps its own intent and plan in `docs/changes/<branch name>/`. The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

- **Users:** one salesperson at a small business that sells software and services to other businesses, using Accountable on their own computer every day. No other systems are involved.
- **Sections:** a Dashboard (the landing page), Organizations, Contacts, Deals and a Pipeline board.
- **Records:** organizations, contacts, deals and activities, plus the stage-change entries the app writes by itself.
- **Running it:** one documented command starts it on Mac, Linux or Windows, and it needs no internet connection. Every change is kept, through a browser refresh and a restart. One documented command resets the data to the sample data.
- **Look:** light mode by default, with a dark mode one click away on every page, for a laptop or desktop screen, following the brand guidelines, which take priority over any general design guidance.

### Not in the product

Sign-in, user accounts or several users; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; making it available beyond the computer it runs on.

## How the spec is organized

Each area file has up to three parts:

- **Decisions:** points the requirements depend on, and what was decided for each. They're numbered across the whole spec (decision 1 to decision 13).
- **Requirements:** what the product does. Requirement IDs (R1, R2, ...) are there so tests can name the requirement they check.
- **Design:** how it's built and looks, in sections D1 to D12. The design is option B, "Command bar": see `docs/mockups/option-b.html` and its two screenshots. Options A and C stay in `docs/mockups/` for reference only. Where the mockup and this spec differ, this spec wins.

IDs are the same across every file, so "decision 3", "R12" or "D4" means the same thing wherever it appears. The index below says which file holds each one.

## Index

| Area file | Covers | Decisions | Requirements | Design |
|---|---|---|---|---|
| [`specs/organizations-and-contacts.md`](specs/organizations-and-contacts.md) | The organization and contact records, and the contacts status filter | | R1, R2, R15 | |
| [`specs/deals.md`](specs/deals.md) | The deal record, stages, stage changes, probability, late deals and expected revenue | 3, 4, 5, 9 | R3, R5, R5a, R6, R7, R8, R9 | |
| [`specs/activities.md`](specs/activities.md) | Activities, follow-ups, timelines and logging an activity | | R4, R10, R12, R17 | |
| [`specs/tables-and-record-pages.md`](specs/tables-and-record-pages.md) | Deleting, the three tables and the record pages | | R11, R14, R16 | D6, D9 |
| [`specs/pipeline.md`](specs/pipeline.md) | The Pipeline board | 6, 7 | R18 | D8 |
| [`specs/dashboard.md`](specs/dashboard.md) | The Dashboard and its figures | | R19 | D7 |
| [`specs/look.md`](specs/look.md) | Fonts, colors and tokens, navigation, page layout and dark mode | 1, 2, 11, 12, 13 | R13, R24 | D4, D5 |
| [`specs/platform.md`](specs/platform.md) | Keeping data, commands, local only, "today", architecture, libraries and code layout | 8, 10 | R20, R21, R23 | D1, D11 |
| [`specs/data-and-api.md`](specs/data-and-api.md) | The database tables and the API endpoints | | | D2, D3 |
| [`specs/sample-data.md`](specs/sample-data.md) | The sample data | | R22 | D10 |
| [`specs/testing.md`](specs/testing.md) | What the backend, frontend and end-to-end tests cover | | | D12 |
