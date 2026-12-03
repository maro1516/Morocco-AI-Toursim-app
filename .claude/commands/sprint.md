---
description: Run every agent task of a sprint in dependency order, then check the gate
argument-hint: <sprint number 1-4>
---
Sprint $ARGUMENTS.
1. Read `docs/STATE.md` and the Sprint $ARGUMENTS section of `docs/BACKLOG.md`.
2. List the tasks: agent tasks in dependency order, and `human:` tasks separately.
3. Do not wait on `human:` tasks: they are deferred and tracked in Jira epic MSJ-95. Run every
   autonomous task first; reach the gate only when its human prerequisites are done.
4. Run the agent tasks one by one exactly as `/next-task` does. Run independent tasks owned by
   different personas in parallel when possible.
5. On a failed acceptance check: fix it, or record the blocker in STATE.md and Jira, then continue
   with tasks that do not depend on it.
6. When every task is ticked, run `/gate-check $ARGUMENTS`, then `/handoff`.
