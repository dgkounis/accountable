# Spec: Look: brand, layout and theme

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Decisions

**1. Fonts and working offline.** The brand fonts come from Google Fonts, but the tests have to run with no internet connection, and the page shouldn't depend on another website to draw. The fonts are bundled with the app using the `@fontsource` packages, and never loaded from the Google Fonts website.

**2. Six stages, five brand colors.** The brand has five accent colors, in the order Sea Green, Marigold, Coral, Cerulean, Raspberry. The pipeline has six stages, and readers expect Won to be green and Lost to be muted. Raspberry is also the brand's alert color, which the app uses for late deals and overdue follow-ups. So New is Sea Mist (neutral), Qualified is Cerulean, Proposal is Marigold, Negotiation is Coral, Won is Sea Green and Lost is a muted Midnight. Raspberry is kept for alerts only. This breaks the brand's color order on purpose (see D4).

**11. Where the theme choice is kept.** R20 keeps every change in the database. The theme choice (Light, Dark or System) is an exception: it's kept in the browser's `localStorage`, not with the user's account, because it's a display preference, not business data, and because the page can then pick the mode before it draws, with no flash of light mode, before it knows who's signed in. The choice belongs to the browser, so a second browser starts in light mode.

**12. The logo mark on black.** The logo mark is a Midnight square with a Sea Green square inside, and Midnight all but disappears on a black top bar (1.7:1). The brand has no dark version of the mark, so in dark mode the outer square is Sea Mist, the brand's ink on dark backgrounds, with the same Sea Green square inside.

**13. Links in each mode.** Links are `--cerulean-text` in both modes, never plain Cerulean, which is only 4.1:1 on white and on the dark page. That's `#0E7698` (5.2:1 on white) in light mode, as it was before dark mode, and the lighter `#58ADC9` in dark mode, so links pass the 4.5:1 rule in D4 in both.

## Requirements

### Screens and behavior

**R13 Navigation**: a bar across the top with Dashboard, Pipeline, Deals, Contacts and Organizations, then the search box (R29), a "New deal" button and the user menu (R28). After signing in, the app opens on the Dashboard, or on the page whose URL was asked for (R27). Every record has its own URL, so a refresh or the browser's back button keeps you where you were.

**R24 Theme**:
- The theme is chosen in the user menu (R28): Light, Dark or System. System follows the device's own light or dark setting, and changes straight away when that setting changes, with no refresh.
- The app opens in light mode until a theme is chosen. After that it opens in the last theme chosen, through a refresh, a restart and signing out and in, in that browser (decision 11). The sign-in screen follows it too.
- The mode is applied before the page draws, so a refresh in dark mode never flashes light first.
- Every section, panel, table, chart, dialog, menu, toast and form control follows the mode, including the browser's own date pickers and scrollbars.
- Switching mode changes only colors: layout, wording and data stay the same.

## Design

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

- A top bar: a rounded panel 20 px from the top of the page. On the left, the logo mark (a `--mark` rounded square with a small Sea Green square inside) and the wordmark "Accountable" in Instrument Sans bold. Next to it, the five sections as tabs with Lucide icons; the active tab is a Sea Green pill with Midnight text. On the right, the search box (D15), a "New deal" button that works from any page, then the user menu button (D13).
- Below it, the content area: a page title and the page's own actions on one row, then panels.
- Designed for 1280 to 1920 px wide, with 32 px page padding (easing down to 16 px in narrow windows). Every page fills the window's width. Narrower windows rearrange instead of scrolling sideways: the dashboard goes to two columns below 1200 px and one below 760 px, record pages stack below 1024 px, the top bar tightens its spacing and narrows the search box to 220 px below 1360 px, shows only the sections' icons below 1280 px, and hides the wordmark (leaving the mark) and narrows the search box to 180 px below 1024 px, so its parts never overlap, and tables and the Pipeline board scroll sideways inside their own box (decision 7).
- Add and edit forms open as centered dialogs, 560 px wide, with labels above fields and errors in Raspberry below them. Enter saves and Escape cancels. A save shows a short toast ("Deal saved"), in Sonner's light or dark look to match the mode.
- Delete confirmations are small dialogs. The title is "Delete <name>?", the body lists what happens to linked records (R11) with counts, and there are two buttons: Cancel (the default) and a Raspberry "Delete" button.
  - Example: "Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone."
  - Example: "This also deletes 6 activities logged on Priya Shah. The 2 deals where Priya Shah is the main contact will be kept, with no main contact."
- Every page has empty, loading and error states.
