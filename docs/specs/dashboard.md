# Spec: Dashboard

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Requirements

### Screens and behavior

**R19 Dashboard**: see D7 for the layout. The figures are:
- Open pipeline (total value of open deals), expected revenue (R9), revenue won in the last 12 months, and win rate in the last 12 months (won deals divided by won plus lost deals, by close date).
- Revenue won per month for 12 months, ending with the current month (line chart).
- Deals won per month for the same 12 months (bar chart).
- The funnel: value reaching each stage from New to Won (decision 3).
- Open pipeline by stage: value and expected revenue for each open stage.
- Follow-ups: overdue ones first (oldest first), then those coming up (soonest first), each with a Done checkbox and a link to its contact or deal.
- Recent activity: the latest 6 timeline entries from across the app, by everyone, stage changes included, each with who added it (R26).
- Every figure is recalculated from the database each time the dashboard is opened, and again after any change made from the dashboard.

## Design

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
   - **Recent activity (4 columns):** the latest 6 timeline entries, each with an icon (Sea Green tint for stage changes), the text, then a link to its record, who added it and how long ago ("Compliance reporting suite · Priya Shah · 2 h ago").

All charts use the brand colors and fonts. Axis text is Instrument Sans 12 px in `--ink-muted`, with faint grid lines and no chart outline. Tooltips are rounded cards in the panel color. Chart colors come from the tokens too, so the charts follow the mode.
