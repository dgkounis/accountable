# Spec: Pipeline board

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**6. Won and Lost columns grow forever.** On a six-column board, the Won and Lost columns would pile up every deal ever closed. Those two columns show only deals closed in the last 90 days, with a link to the Deals table for older ones. The four open columns always show every deal.

**7. Board width.** Six full-width columns don't fit comfortably on a laptop screen. Navigation runs across the top (design option B), so the board gets the full width. The four open columns share the space and are at least 210 px wide. Won and Lost are narrower columns (196 px) of compact cards. Everything fits from about 1400 px wide; below that, the board scrolls sideways.

## Requirements

### Screens and behavior

**R18 Pipeline board**:
- Six columns in stage order. Each column header shows its stage, how many deals it has, its total value and, for open stages, its expected revenue. The Won and Lost columns show total value only and are limited to the last 90 days (decision 6).
- Above the board: the total value and expected revenue of all open deals.
- Dragging a card to any place in any column moves it there. Within a column, the card stays exactly where it was dropped, and keeps that place after a refresh.
- When a card moves, every total updates straight away, and the change is then saved. If saving fails, the card goes back to where it was and a message explains what happened.
- Each column has an "Add deal" button that opens the new-deal form with the stage filled in. The new deal goes to the top of that column.
- A card shows the deal name, organization, value, probability and close date. Late deals have a Raspberry "Late" tag and their close date in Raspberry. Clicking a card opens the deal.
- Cards can also be moved with the keyboard (dnd-kit's keyboard sensor): Space picks up the focused card, the arrow keys move it, Space or Enter drops it and Escape cancels. Enter on a card that isn't being moved opens the deal.

## Design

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
