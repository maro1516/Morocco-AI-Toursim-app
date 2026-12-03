---
description: Pick the next unblocked backlog task and run it through its owner persona
argument-hint: [persona or task id, optional]
---
1. Read `docs/STATE.md`. Read only the current sprint section of `docs/BACKLOG.md`.
2. Choose the task: if "$ARGUMENTS" is a task id, use it; if it is a persona, take that
   persona's first unchecked task; otherwise the first unchecked task whose dependencies are ticked.
3. If the task is marked `human:`, do not stop: confirm its issue exists in Jira epic MSJ-95 (create it
   if not, per CLAUDE.md rule 9), apply the workaround, and pick the next autonomous task instead.
   Only a blocking payment interrupts Marouane (CLAUDE.md rule 10).
4. Delegate to the persona in the task's `owner:` field, passing only: the task text, its
   acceptance criteria, and the CODEMAP rows it names.
5. When the persona reports done, have qa-engineer confirm the acceptance criteria with evidence.
6. Tick the checkbox in BACKLOG.md and add `— evidence: <one line>`.
7. Run `/handoff`.
