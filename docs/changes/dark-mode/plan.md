# Plan: dark mode

How the change in `intent.md` is built. `docs/spec.md` already describes the product with dark mode in it (R24, decisions 11 to 13, the D4 token table), and is the authority for every value here.

How it works, in short: dark mode is `data-theme="dark"` on `<html>`. Light mode is no attribute, so it's today's `:root` tokens, untouched. `tokens.css` gains a `:root[data-theme="dark"]` block that redefines the same tokens, and every color now written anywhere else is moved to a token. A small inline script in `index.html` applies the saved choice before the page draws. No new dependencies: Lucide has the icons, Sonner has a dark look, and Recharts and SVG accept CSS variables.

## Files that change

**Colors and tokens**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | New tokens from D4 (`--lost-text`, `--on-bright`, `--on-strong`, `--mark`, `--link`, `--shadow`, `--overlay`, plus stage and status tokens for the colors now in `stages.ts`), each with today's value in light mode. Then the `:root[data-theme="dark"]` block, with `color-scheme: dark` |
| `frontend/src/styles/global.css` | Every written-in color replaced by a token, as described below. Styles for the toggle button |
| `frontend/src/lib/stages.ts` | Stage and status `color`, `onColor` and `text` become `var(--…)` strings. `INK` and `SEA_GREEN` are removed |
| `frontend/src/components/Chips.tsx` | Chip tints mix into `var(--panel)` instead of `white` |
| `frontend/src/components/DoneCheckbox.tsx` | Tick in `var(--on-bright)` instead of Midnight |
| `frontend/src/charts/Measured.tsx` | `AXIS.fill` becomes `var(--ink-muted)`, `GRID` becomes `var(--ink-line)` |
| `frontend/src/charts/RevenueLine.tsx` | Line, fill and dots in `var(--sea-green)`, the dots' ring in `var(--panel)` |
| `frontend/src/charts/DealsWonBars.tsx` | Bars in `var(--sea-green)`, hover band from `--ink` |
| `frontend/src/charts/Funnel.tsx` | Join shapes from `--ink` |

These rewrites give exactly today's color in light mode:

- `color-mix(in srgb, X N%, white)` becomes `color-mix(in srgb, X N%, var(--panel))`, because the panel is white in light mode.
- `rgba(7, 59, 76, A)` becomes `color-mix(in srgb, var(--ink) A%, transparent)`, or `--shadow` / `--overlay` for shadows and the dialog backdrop.
- `#fff` backgrounds become `var(--panel)`, and `#fff` text becomes `var(--on-strong)`.
- Text on Sea Green, Marigold, Coral and Sea Mist fills (primary buttons, the active tab, stage segments) uses `--on-bright` instead of inheriting `--ink`, which turns Sea Mist in dark mode. Hover shading on those fills mixes in `--on-bright`, so it still darkens in dark mode.
- Links use `--link`, which is `--cerulean` in light mode (decision 13). The logo square uses `--mark`.

**The toggle and remembering the choice**

| File | Change |
|---|---|
| `frontend/index.html` | Inline script in `<head>`: reads `accountable-theme` from `localStorage` and sets `data-theme="dark"` if it says `"dark"`. Wrapped in `try`, so blocked storage just means light mode |
| `frontend/src/lib/theme.ts` | `THEME_KEY`, `readTheme()`, `setTheme(theme)` (sets or removes the attribute and saves the choice), and `useTheme()`, built on `useSyncExternalStore`, so the toggle and the Toaster stay in step |
| `frontend/src/components/ThemeToggle.tsx` | Icon button named "Dark mode" with `aria-pressed`, showing Lucide `Moon` in light mode and `Sun` in dark mode |
| `frontend/src/components/TopBar.tsx` | The toggle goes between the tabs and "New deal" (D5). `marginLeft: auto` moves from "New deal" to the toggle |
| `frontend/src/App.tsx` | `<Toaster theme={theme}>` |

**Tests**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.test.ts` | New: light tokens unchanged, dark contrast, matching token names, no colors outside `tokens.css` |
| `frontend/src/lib/theme.test.ts` | New: reading and saving the choice |
| `frontend/src/components/ThemeToggle.test.tsx` | New: the toggle |
| `frontend/src/components/layout.test.tsx` | The top bar test also finds the toggle |
| `e2e/theme.spec.ts` | New: dark mode end to end |

**Docs**

| File | Change |
|---|---|
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The screenshots (intent success criterion 4) |
| `docs/STATUS.md` | Dark mode added to Done, test counts updated, this change's checks by hand |
| `docs/spec.md` | Already updated. Corrected only if building turns up something it gets wrong |

## Order of work

Each phase ends with `npm run check:quick` passing. The full `npm run check`, end-to-end tests included, also runs at the end of phases 1, 3 and 5.

**Phase 1: every color becomes a token, with light mode unchanged.**
1. Write `tokens.test.ts` with the light-values test and the no-colors-outside-tokens test. The second fails, listing every written-in color.
2. Add the new tokens to `:root` with today's values.
3. Rewrite `global.css`, `stages.ts`, `Chips.tsx`, `DoneCheckbox.tsx` and the four chart files to use tokens, until the test passes.
4. Run the full `npm run check`. Every existing unit and end-to-end test must pass unchanged. That's the evidence that light mode still works. Compare the dashboard and pipeline in Chrome with `main`, side by side.

This phase is the one most likely to change light mode by accident, so it has no dark mode in it and stands on its own.

**Phase 2: dark tokens.**
1. Add the contrast and matching-names tests to `tokens.test.ts`. Both fail with no dark block.
2. Add `:root[data-theme="dark"]` with the D4 values and `color-scheme: dark`, until both pass.
3. Set the attribute by hand in Chrome's developer tools and look at the dashboard and pipeline.

**Phase 3: the toggle, remembering the choice, and toasts.**
1. Write `theme.test.ts` and `ThemeToggle.test.tsx` first, then `theme.ts` and `ThemeToggle.tsx`.
2. Add the toggle to `TopBar.tsx`, and extend `layout.test.tsx`.
3. Add the inline script to `index.html`, and `theme={theme}` to the Toaster.
4. Write `e2e/theme.spec.ts`. Run the full `npm run check`: `e2e/layout.spec.ts` confirms the wider top bar still fits from 1920 down to 768 px.

**Phase 4: every screen in dark mode.**
Go through each screen in Chrome in dark mode and fix what's wrong, using tokens only: dashboard (every chart, its tooltips, the follow-ups dialog), pipeline (dragging a card, a late card, Won and Lost columns), the three tables (search, filter, actions menu, empty search), the three record pages (timeline, Log activity, date and time pickers), every form and delete dialog, a toast, and the loading, empty and error states.

**Phase 5: screenshots and docs.**
1. Take the four screenshots in Chrome at 1440 by 900 on the sample data (`npm run seed` first), saved in this folder.
2. Update `docs/STATUS.md`.
3. Run the full `npm run check` (intent success criterion 1).

## Risks

1. **Light mode changes by accident** (intent: "looks exactly as it does today"). Many colors move in phase 1. *Mitigation:* each rewrite is chosen to give the same color in light mode, phase 1 has no dark mode in it, the token test pins every light value, the existing suite must pass unchanged, and the side-by-side check with `main` covers what tests can't, such as a `color-mix` that renders slightly differently.
2. **Recharts doesn't pass `var()` through.** Chrome accepts `fill="var(--sea-green)"` on SVG elements, but a Recharts prop might copy or compute the value instead of writing it to the DOM. *Mitigation:* look at the charts in phase 1, and set the color through `style` for any prop that doesn't work.
3. **Text that inherits `--ink` on a bright fill turns Sea Mist in dark mode**, which is unreadable on Sea Green, Marigold or Coral. The contrast test checks tokens, not where they're used. *Mitigation:* phase 1 gives every bright fill an explicit `--on-bright`, and phase 4 looks at every button, tab, chip and stage segment in dark mode.
4. **The saved key drifts** between the inline script in `index.html` and `theme.ts`, which can't share code. *Mitigation:* the end-to-end reload test fails if they don't match, because the page would come back in light mode.
5. **A flash of light mode on reload** if the script runs too late. *Mitigation:* it's a plain inline script in `<head>`, not a module, so it runs before the body is drawn. Checked by hand with a reload in dark mode.
6. **Sonner's dark look doesn't match black panels.** *Mitigation:* if it looks out of place in phase 4, set Sonner's own CSS variables from tokens in `tokens.css`.
7. **The toggle crowds the top bar** in narrow windows. *Mitigation:* it's an icon-only button at every width, and `e2e/layout.spec.ts` already fails if the top bar overflows from 1920 down to 768 px.
8. **The no-colors-outside-tokens test catches legitimate text**, such as `white-space` or a color word in a comment. *Mitigation:* the test matches color values (hex, `rgb(`, `rgba(`, and `white` or `black` used as a value), not every occurrence of the words.

## Proof

**Unit tests (Vitest), new**

`frontend/src/styles/tokens.test.ts` reads the stylesheets and source as text:
- *Light tokens keep their values* (intent success criterion 3): every token in today's `:root` block has today's value. The test holds that list.
- *Dark text meets the contrast rule* (R24, D4): `--ink`, `--ink-muted`, the five `-text` tokens and `--lost-text` each reach at least 4.5:1 on both the dark `--panel` and the dark `--page`. Translucent tokens are blended onto the background first. The WCAG contrast formula is a few lines in the test, with no library.
- *Dark mode defines no new colors*: every token in the dark block also exists in the light block.
- *Colors live only in `tokens.css`* (intent: "no scattered overrides"): no other `.css`, `.ts` or `.tsx` file in `frontend/src` contains a color value. Test files are left out.

`frontend/src/lib/theme.test.ts`:
- With nothing saved, the mode is light.
- A saved `"dark"` is read as dark. Anything else, or storage that throws, is read as light.
- Setting dark adds the attribute and saves `"dark"`. Setting light removes the attribute and saves `"light"`.

`frontend/src/components/ThemeToggle.test.tsx`:
- In light mode the button "Dark mode" isn't pressed.
- Clicking it switches to dark mode: the button is pressed, `<html>` has `data-theme="dark"`, and the choice is saved.
- Clicking again switches back to light.
- With `"dark"` already saved, it starts pressed.

`frontend/src/components/layout.test.tsx`, extended: the top bar has the "Dark mode" button alongside the five tabs and "New deal".

**End-to-end tests (Playwright, Chrome), new**

`e2e/theme.spec.ts` (intent success criterion 2):
- A fresh browser opens the dashboard in light mode: the page background is `#F0F4F5` and "Dark mode" isn't pressed.
- Clicking "Dark mode" turns the page background `#04232E` and panels black.
- Going to the Pipeline keeps dark mode.
- After a reload, the page is still dark, which proves the choice is remembered.
- Opening "New deal" shows a black dialog, which proves dialogs follow the mode.
- Turning dark mode off and reloading brings back light mode.

Like every end-to-end test, it fails on any console error or any request outside localhost.

**Existing tests**

All 151 backend, 241 frontend unit and 43 end-to-end tests pass unchanged after phase 1, and again at the end. Unit coverage stays above 80%.

**Checks by hand** (for `docs/STATUS.md`)

- [ ] Light mode, side by side with `main` at the same window size: dashboard, pipeline, a table, a record page, a dialog and a toast look the same, apart from the toggle.
- [ ] Dark mode: every screen in phase 4 is readable, with no white patches, no Midnight text on black, and visible focus rings.
- [ ] Charts in dark mode: axis text, grid lines, tooltips, the revenue line's dots and the funnel's join shapes are all visible.
- [ ] Reloading a page in dark mode shows no flash of light mode.

**Screenshots**

`dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` in this folder (intent success criterion 4).
