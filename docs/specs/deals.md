# Spec: Deals and stages

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**3. What the funnel measures.** The funnel shows how much value reaches each stage. A deal at Negotiation has also passed through Qualified and Proposal, and a lost deal reached some stage before it was lost. Each deal counts in every stage up to the furthest stage it has ever reached. That's kept on the deal itself (`furthest_stage`), not worked out from timeline entries, because those entries can be deleted (decision 4). Lost deals count up to the furthest open stage they reached before being lost. The Lost stage itself is not a step in the funnel.

**4. Editing stage-change entries.** Stage-change entries can be edited and deleted like any other timeline entry. Only their wording and their date and time can be edited: the from and to stages are fixed, because they describe a move that happened. Editing or deleting an entry never changes the deal's stage, probability or close date. The funnel doesn't depend on these entries (decision 3).

**5. Won or Lost deals with no close date.** The close date is optional, but the revenue-won chart needs a date to put each won deal in a month. Moving a deal to Won or Lost sets the close date to today. After that, the deal form won't save a Won or Lost deal with an empty close date.

**9. Hand-set probability while changing stage.** A probability set by hand is kept until the stage changes. If the stage and the probability change in the same save, the hand-set probability wins. If only the stage changes, the new stage's usual probability is used. The close date works the same way: one typed in the same save as a move to Won or Lost is kept, instead of becoming today.

## Requirements

### Records

**R3 Deal**: a potential sale. `name` (required), `organization` (optional), `main contact` (optional; any contact can be picked, and the picker shows that organization's contacts first), `stage` (required; one of New, Qualified, Proposal, Negotiation, Won, Lost), `value` (required, whole US dollars, 0 or more), `probability` (whole percent from 0 to 100; defaults to the stage's usual probability), `close date` (the expected or actual close date; optional while the deal is open, required once it's Won or Lost; see decision 5), and `position` (its place in its pipeline column, not shown in forms).

**R5 Stage change**: a timeline entry recording a deal's move: `deal`, `from stage` (empty for the deal's first stage), `to stage`, `description` (defaults to text such as "Moved from Proposal to Negotiation", or "Created at New" for the first stage), `changed at`, `changed by` (the person who made the move, R26). One is written when a deal is created and one every time its stage changes, however the change was made. Its description and `changed at` can be edited, and it can be deleted (decision 4).

**R5a Furthest stage**: each deal keeps `furthest_stage`, the furthest open stage it has reached (Won counts as the furthest of all). It's updated every time the stage changes and never goes backwards. The funnel uses it (decision 3).

**R6 Usual probabilities**: New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100%, Lost 0%. Open stages are New to Negotiation. Closed stages are Won and Lost. The stages are fixed.

### Business rules

**R7 Changing stage** (on the board, in the deal form or anywhere else):
- A stage-change entry such as "Moved from Proposal to Negotiation" is written (R5).
- The probability becomes the new stage's usual probability, unless the same save also changed the probability by hand (decision 9).
- On a move to Won or Lost, the close date becomes today (the user's own date, decision 10), unless the same save also set the close date by hand (decision 9). It can still be edited afterwards.
- On a move from Won or Lost back to an open stage, the close date is left as it was and becomes the expected close date again.
- A deal whose stage changes in the form, without being dragged, goes to the top of its new column.

**R8 Late deal**: a deal in an open stage whose close date is before today. Deals with no close date are never late.

**R9 Expected revenue**: value times probability, added up over open deals only.
