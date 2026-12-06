# Spec: Activities, follow-ups and timelines

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Requirements

### Records

**R4 Activity**: something that happened, or needs to happen, with a contact or deal. `type` (required; note, call or email), linked to exactly one contact or exactly one deal, `description` (required, multi-line), `occurred at` (date and time, defaults to now), `follow-up date` (optional), `done` (true or false; only matters when there is a follow-up date).

### Business rules

**R10 Follow-ups**: a follow-up is an activity that has a follow-up date and isn't done. It's *overdue* if the follow-up date is before today, and *coming up* if it's due today or within the next 7 days. Follow-ups due later than that appear only in timelines. Marking a follow-up done removes it from the dashboard at once.

**R12 Timelines** (always newest first, by `occurred at` or `changed at`):
- A deal's timeline shows its activities and its stage changes.
- A contact's timeline shows activities logged on the contact, plus the activities and stage changes of the deals where they're the main contact. This is worked out each time it's shown, so changing a deal's main contact moves those entries to the new contact.
- An organization's timeline shows everything on its contacts' and deals' timelines, with no duplicates.
- Each entry says which contact or deal it belongs to whenever that isn't the record being viewed.
- Each entry shows who added it, or for a stage change, who made the move (R26).

### Screens and behavior

**R17 Logging activities**: from a contact or a deal page, pick a type, write a description, optionally change the date and time, and optionally add a follow-up date. Until the user changes it, the date and time keep up with the clock, and the time of saving is what's stored. Each activity in a timeline has Edit, Delete and, if it has a follow-up, a Done checkbox. Stage-change entries have Edit (wording and date and time only) and Delete. An edit sends the date and time only if it was changed, so editing the wording never moves an entry in the timeline.
