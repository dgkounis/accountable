# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The choice is remembered in the browser (localStorage), not the database. It's a display preference, not business data, so R20 in spec.md gains an exception for it. The mode is applied before the page draws, so there's no flash of light mode on load.
- Light mode looks exactly as it does today, apart from the toggle. A unit test proves every light token keeps today's value, and the plan lists a check by hand of the light screens.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. A new unit test proves that every light-mode token keeps its current value.
4. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
