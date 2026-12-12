# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. The conversation may have been cleared since, so look in `git log main..HEAD`, the change's plan (its differences from what was built are listed in `docs/STATUS.md`) and the Stop hook's failures in the session logs, as well as the conversation. Claude Code keeps one log file per session, `<session id>.jsonl`, under `~/.claude/projects/`, in the folder named after the project's full path with each `:`, `\` and `/` turned into `-`. Running `grep -l "Failing checks: [a-z]"` over that folder finds the sessions where the Stop hook sent failures back, and the text after each match names the failing checks (searching for the hook's other words also finds sessions that only read its source). Each line of a log is one JSON event and can be very long, so read the failures with a short script rather than a long `grep -o` pattern. For each failure, look at what ran just before it, such as a test run left going in the background: the cause may be there rather than in the failing check.
2. Write it down in `docs/STATUS.md`, under the change's review findings: each finding, fixed or not, where the review itself was wrong, and anything else that went wrong. That record is how the next round can tell what has happened twice.
3. For a mistake that has happened twice, on this change or an earlier one in `docs/STATUS.md`, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If a tool already caught and fixed it, it needs no rule.
4. Remove anything out of date.
5. Tell the person what you changed, and what you suggest but didn't change.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
