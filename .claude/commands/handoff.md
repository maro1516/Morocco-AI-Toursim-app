---
description: Write the end-of-run handoff so the next run starts without re-reading the code
---
Rewrite `docs/STATE.md` (keep it under 40 lines):
- Current sprint and date.
- Last run: 3-6 bullets of what changed, with task ids.
- Next tasks: the next 3-5 in order, `human:` ones flagged.
- Blockers.
- Key references (unchanged unless they changed).
Then make sure every file you created or repurposed has a correct row in `docs/CODEMAP.md`.
Sync Jira (project MSJ, keys in `docs/JIRA.md`): move each task finished this run to Terminé with a
one-line evidence comment; add any new human blocker to epic MSJ-95. Keep it to these calls only.
Commit with a message naming the task ids.
