---
description: Verify a TRL gate with evidence and ask the CEO for sign-off
argument-hint: <sprint number 1-4>
---
1. Read the Gate block of Sprint $ARGUMENTS in `docs/BACKLOG.md`.
2. Delegate to qa-engineer: test every criterion, run every command or query it needs, and write
   `docs/gates/TRL{target}.md` with PASS/FAIL, the evidence and the date for each line.
3. Delegate to security-engineer for the security criteria.
4. Delegate to ceo: sign off only if every line is PASS. Otherwise list the gaps as new tasks.
5. If signed off, update STATE.md: current sprint +1, and the TRL reached.
