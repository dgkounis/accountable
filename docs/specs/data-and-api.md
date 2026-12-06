# Spec: Data model and API

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Design

### D2 Data model

```
users           id, name, email, created_at, updated_at
organizations   id, name, website, industry, notes,
                created_by -> users.id, updated_by -> users.id,
                created_at, updated_at
contacts        id, name, email, phone, job_title, status,
                organization_id -> organizations.id  ON DELETE SET NULL,
                created_by -> users.id, updated_by -> users.id,
                created_at, updated_at
deals           id, name, stage, furthest_stage, value_cents, probability, close_date, position,
                organization_id -> organizations.id  ON DELETE SET NULL,
                contact_id      -> contacts.id       ON DELETE SET NULL,
                created_by -> users.id, updated_by -> users.id,
                created_at, updated_at
activities      id, type, description, occurred_at, follow_up_date, done,
                contact_id -> contacts.id  ON DELETE CASCADE,
                deal_id    -> deals.id     ON DELETE CASCADE,
                CHECK (exactly one of contact_id, deal_id is set),
                created_by -> users.id, updated_by -> users.id,
                created_at, updated_at
stage_changes   id, from_stage, to_stage, description, changed_at,
                deal_id -> deals.id  ON DELETE CASCADE,
                changed_by -> users.id
```

- `users.id` is the person's Supabase user id, as text. The app never deletes a user, so the author columns need no delete rule. The row with the id `sample-data` is the "Sample data" user (decision 14).
- `created_by`, `updated_by` and `changed_by` are required. A migration adds them, with the "Sample data" user, and credits every row already there to it (decision 14). Every write sets them from the signed-in user (R26): a create sets `created_by` and `updated_by`, an edit sets `updated_by`, and a stage change sets the entry's `changed_by`. Editing a stage-change entry doesn't change `changed_by`, because it records who made the move.

- `value_cents` is the deal's value in US cents, as a whole number. The API and the screens use whole dollars (R3), and the backend converts on the way in and out. Storing cents means invoices in a later ERP won't need existing data converted.
- `probability` is a whole number from 0 to 100.
- `close_date` and `follow_up_date` are `Date` columns (no time).
- `occurred_at`, `changed_at`, `created_at` and `updated_at` are timezone-aware `DateTime` columns, always stored in UTC. Postgres stores them as `timestamptz`. SQLite has no time zone type, so a small SQLAlchemy column type in `db.py` stores UTC and marks values as UTC when reading them back. The API sends and receives ISO 8601 with a UTC offset. The browser shows times in local time, and converts a time typed into a form to UTC before sending it.
- `stage`, `status` and `type` are text fields, checked against their allowed values.
- `position` is a whole number, counted within a stage, starting at 0 for the top card. A move renumbers the cards in the columns it affects. That's simple and quick at this size (1,000 deals or fewer).
- There are indexes on every foreign key, on `deals(stage, position)` and on `activities(follow_up_date, done)`.

### D3 API

All responses are JSON under `/api`. Every route needs `Authorization: Bearer <access token>` and answers 401 without a valid one (D14). Requests carry the browser's local date in `X-Local-Date` (decision 10, D1). Validation errors come back as 422 with an error for each field, and the form shows each error under its field.

| Method and path | Purpose |
|---|---|
| `GET /api/me` | The signed-in user: `{id, name, email}` (D14) |
| `GET /api/search?q=` | Up to 6 organizations, contacts and deals whose name contains `q`, ignoring case (R29, D15) |
| `GET /api/meta` | Stages (order, label, usual probability, open or closed), contact statuses, activity types |
| `GET /api/organizations` | All organizations, each with `contact_count`, `open_deal_count` and `open_value` |
| `POST /api/organizations` | Create an organization |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals, and `created_by` and `updated_by` |
| `PATCH /api/organizations/{id}` | Update an organization |
| `DELETE /api/organizations/{id}` | Delete an organization (R11) |
| `GET /api/organizations/{id}/delete-impact` | `{contacts: n, deals: n}` for the confirmation |
| `GET /api/organizations/{id}/timeline` | Combined timeline (R12) |
| `GET /api/contacts` | All contacts, each with the organization's name |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts/{id}` | Same pattern; `GET` includes their organization, their deals, and `created_by` and `updated_by` |
| `GET /api/contacts/{id}/delete-impact` | `{activities: n, deals: n}` |
| `GET /api/contacts/{id}/timeline` | Contact timeline (R12) |
| `GET /api/deals` | All deals, each with organization and contact names, `expected_revenue` and `is_late` |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals/{id}` | Same pattern; `GET` includes `created_by` and `updated_by`. `POST` and `PATCH` apply R7. A `probability` or `close_date` sent in the same request as a new `stage` counts as set by hand and is kept (decision 9), so the deal form sends them only when they were typed |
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
- Every timeline entry has the same shape: `{kind: "activity" | "stage_change", id, at, by: {id, name}, type?, description?, follow_up_date?, done?, from_stage?, to_stage?, contact: {id, name}?, deal: {id, name}?}`. `by` is who added the activity, or who made the move (R26).
- `created_by` and `updated_by` on a record are `{id, name}`. No request can set them, or `by`: the backend ignores any such field in a request body and takes the user from the token (R26).
- The business rules (R7 to R12) live in one backend module (`backend/app/rules.py`) with no web code in it, so pytest can test them directly.
- Each router holds its own SQLAlchemy Core statements, including its delete-impact counts and, for search, its matching (D15). The timelines, which three routers share, are built in `backend/app/timeline.py`. The dashboard's queries live in its router.
- The frontend's API types are generated, not written by hand. `npm run api:types` saves the backend's OpenAPI description to `frontend/src/api/openapi.json`, then `openapi-typescript` turns it into `frontend/src/api/schema.d.ts`. A backend test fails if the saved description no longer matches the backend, so the types can't drift.
