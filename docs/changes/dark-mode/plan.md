# Plan: dark mode

How the change in `intent.md` is built. `docs/spec.md` is updated in the same branch (see "Spec updates").

## Approach

- **One attribute switches the mode.** Dark mode is `data-theme="dark"` on `<html>`. Light mode is no attribute at all, so light mode is today's `:root` tokens, untouched.
- **All colors become tokens.** `tokens.css` keeps today's `:root` block and gains a `:root[data-theme="dark"]` block that redefines the same tokens. Every color now written elsewhere (in `global.css`, `lib/stages.ts` and the charts) is rewritten to use a token, in a way that gives the same color in light mode as today.
- **No flash on load.** A small inline script in `index.html`'s `<head>` reads the saved choice from `localStorage` and sets the attribute before the page draws. It is wrapped in `try`, so a browser that blocks storage just gets light mode.
- **The toggle** is a button in the top bar, between the tabs and "New deal", on every page. It shows Lucide `Moon` in light mode and `Sun` in dark mode, has the accessible name "Dark mode" and `aria-pressed`. Clicking it sets the attribute and saves `"dark"` or `"light"` to `localStorage` under `accountable-theme`.
- **No new dependencies.** Lucide, Sonner and Recharts already cover everything.

## Dark tokens

The values are in the D4 token table in `docs/spec.md`, which is the authority. They follow the brand skill: page `#04232E`, black panels and cards, Sea Mist ink, and the brand colors lightened for text on dark. Each dark text token was measured at 4.5:1 or more on both black and the page (the lowest is `--ink-muted` at 4.8:1 on the page), and the contrast test (see "Proof") keeps it that way. The five brand fills and Sea Mist keep their values in both modes. Links use `--cerulean` in light mode, as today, and `--cerulean-text` in dark mode (spec decision 13), through a `--link` token.

**New tokens**, each holding today's value in light mode, so nothing changes there:

- `--on-bright`: Midnight in both modes. Text and icons on Sea Green, Marigold, Coral and Sea Mist fills (primary buttons, the active tab, stage segments, the done checkbox tick). Today these inherit `--ink`, which turns Sea Mist in dark mode and would be unreadable.
- `--on-strong`: white in both modes. Text on Cerulean and Raspberry fills (replaces `#fff`).
- `--mark`: Midnight in light, Sea Mist in dark, for the logo square (spec decision 12).
- `--link`: `--cerulean` in light, `--cerulean-text` in dark.
- `--shadow`: Midnight in light, black in dark. Card lift, dialog and tooltip shadows.
- `--overlay`: Midnight at 35% in light, black at 60% in dark. Behind dialogs.
- `--lost-text`, and stage and status tokens for the colors now held in `stages.ts`.

`:root[data-theme="dark"]` also sets `color-scheme: dark`, so date and time pickers and scrollbars match.

## Converting colors written outside the tokens

These rewrites give exactly today's color in light mode:

- `color-mix(in srgb, X N%, white)` becomes `color-mix(in srgb, X N%, var(--panel))`. The panel is white in light mode, so the result is the same. In dark mode it mixes toward black, which gives soft chips and tints on black panels.
- `rgba(7, 59, 76, A)` becomes `color-mix(in srgb, var(--ink) A%, transparent)`, or `--shadow` / `--overlay` for shadows and the dialog backdrop.
- `#fff` backgrounds become `var(--panel)`. `#fff` text becomes `var(--on-strong)`.
- Hover shading on bright fills (`color-mix(... var(--ink) 8%, var(--sea-green))`) uses `--on-bright`, so it still darkens in dark mode.
- `lib/stages.ts`: each stage's and status's `color`, `onColor` and `text` become `var(--…)` strings. Every place that uses them (chips, dots, the stage ribbon, card probability bars, the funnel) already passes them to CSS or to an SVG fill, and both accept `var()`. `INK` and `SEA_GREEN` go: their two users switch to tokens.
- Charts: `AXIS.fill` becomes `var(--ink-muted)`, `GRID` becomes `var(--ink-line)`, bar and line fills become `var(--sea-green)`, the revenue dots' white ring becomes `var(--panel)`, and the funnel's join shapes and the bar chart's hover band use `--ink` mixes. Tooltips already use `.chart-tip`, which gets its colors from tokens.
- Toasts: Sonner's `<Toaster>` gets `theme={theme}`, its built-in light and dark looks. Light is today's look.

When this is done, a search for hex and `rgba(` colors in `frontend/src` finds them only in `tokens.css`.

## Files

| File | Change |
|---|---|
| `frontend/index.html` | Inline script that applies the saved mode before the page draws |
| `frontend/src/styles/tokens.css` | New tokens, and the `:root[data-theme="dark"]` block |
| `frontend/src/styles/global.css` | Every written-in color replaced by a token, and the toggle's style |
| `frontend/src/lib/theme.ts` | `readTheme()`, `applyTheme(theme)` (sets the attribute and saves it), and a `useTheme()` hook built on `useSyncExternalStore`, so the toggle and the Toaster stay in step |
| `frontend/src/components/ThemeToggle.tsx` | The toggle button |
| `frontend/src/components/TopBar.tsx` | Adds the toggle |
| `frontend/src/App.tsx` | `<Toaster theme={theme}>` |
| `frontend/src/lib/stages.ts` | Colors as `var(--…)` |
| `frontend/src/components/Chips.tsx`, `DoneCheckbox.tsx` | Tokens instead of `white` and Midnight |
| `frontend/src/charts/Measured.tsx`, `RevenueLine.tsx`, `DealsWonBars.tsx`, `Funnel.tsx` | Tokens instead of written-in colors |
| `frontend/src/styles/tokens.test.ts` | The token and contrast tests |
| `frontend/src/components/ThemeToggle.test.tsx` | Toggle unit test |
| `e2e/theme.spec.ts` | End-to-end test |
| `docs/changes/dark-mode/*.png` | The four screenshots |
| `docs/spec.md`, `docs/STATUS.md` | Updated |

## Steps

1. **Tokens and conversion, light mode only.** Add the new tokens and move every written-in color to a token, with no dark block yet. Write the token test first. Then the whole suite, including the end-to-end tests, should pass unchanged. This is the step most likely to change light mode, so it lands on its own.
2. **Dark block and contrast test.** Add `:root[data-theme="dark"]` and adjust values until the contrast test passes.
3. **Toggle and remembering the choice.** `theme.ts`, `ThemeToggle`, the inline script, the Toaster theme, and their unit and end-to-end tests.
4. **Look at every screen in dark mode** in Chrome (dashboard, pipeline while dragging, the three tables, record pages, every dialog, the actions menus, a toast, the follow-ups dialog, empty and error states) and fix what looks wrong, using tokens only.
5. **Screenshots, spec and status.** Take the four screenshots, update `docs/spec.md` and `docs/STATUS.md`, run `npm run check`.

## Proof

**Automated** (new tests):

- `tokens.test.ts` (Vitest) reads `tokens.css` as text:
  - *Light tokens unchanged:* every token in today's `:root` block still has today's value. The test holds that list of values.
  - *Dark contrast:* each text token in the dark block (`--ink`, `--ink-muted`, and the five `-text` tokens, plus Lost and statuses) reaches at least 4.5:1 on both dark `--panel` and dark `--page`. Translucent tokens are blended onto the background first. The contrast formula is a few lines of WCAG math in the test, with no library.
  - *Same token names:* every token redefined in the dark block exists in the light block, so dark mode can't introduce a color that light mode lacks.
- `ThemeToggle.test.tsx` (Vitest): it starts in light mode, a click turns on dark mode (attribute, `aria-pressed`, saved value), a second click turns it off, and a saved `"dark"` is picked up at start.
- `e2e/theme.spec.ts` (Playwright, intent success criterion 2):
  - A fresh browser opens in light mode: the page background is `#F0F4F5`.
  - Clicking "Dark mode" turns the page background `#04232E` and the panels black.
  - Going to the Pipeline keeps dark mode, and so does a reload.
  - Opening "New deal" shows a dark dialog, which proves dialogs follow the mode.
  - Turning dark mode off and reloading gives light mode again.
  - Like every end-to-end test, it fails on any console error.
- The existing suite, end-to-end tests included, passes unchanged after step 1. That's the evidence light mode still works.

**Checks by hand:**

- [ ] Light mode, side by side with the current `main` at the same window size: dashboard, pipeline, a table, a record page, a dialog and a toast all look the same apart from the toggle.
- [ ] Dark mode: every screen in step 4 is readable, with no white flashes, no Midnight-on-black text and no missing outlines on focus.
- [ ] Reloading a page in dark mode shows no flash of light mode.
- [ ] Charts in dark mode: axis text, grid lines, tooltips, the revenue line's dots and the funnel's join shapes are all visible.

**Screenshots** (intent success criterion 4): `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` in this folder, taken in Chrome at 1440 by 900 on the sample data.

## Spec updates

Done before building. `docs/spec.md` now has: the Look line; decisions 11 (the choice is kept in the browser), 12 (the logo mark on black) and 13 (links in each mode); the R20 exception; R24 Dark mode; the dark column and new tokens in D4; the toggle and toasts in D5; mode-neutral panels in D5, D6 and D8; chart colors in D7; `theme.ts` and `index.html` in D11; the new tests in D12; and "following the device's own dark mode setting" in place of "dark mode" under "Not in the product".

## Risks

1. **Recharts and `var()` in SVG attributes.** Chrome accepts `fill="var(--sea-green)"` on SVG elements, but if a Recharts prop doesn't pass the value through to the DOM as written, set it through `style` instead. The hand check of the charts catches this.
2. **Light mode changing by accident** in step 1. Every rewrite is chosen to give the same color. The existing end-to-end suite and the side-by-side check with `main` cover what the token test can't.
3. **Sonner's dark look** may not match the black panels exactly. If it looks out of place, style it through Sonner's own CSS variables, set from tokens in `tokens.css`.
