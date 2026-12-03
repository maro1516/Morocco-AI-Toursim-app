# Gate check TRL 7: prototype demonstrated in its real environment (2 December 2026)

TRL 7 means the full product has been used for real, by real travellers and partners, on production.
A gate passes on evidence only: each line needs a link to a result, not a statement.

| # | Condition | Status | Evidence / what is missing | Who |
| --- | --- | --- | --- | --- |
| 0 | TRL 6 passed (docs/gates/TRL6.md) | NOT YET | Gemini key (MSJ-124) + live check (MSJ-144); GitHub linked (MSJ-123) so CI runs | Owner, then agent |
| 1 | Product live on the real domain with monitoring | PASS | moroccoaitour.com on Firebase Hosting; smoke test after every deploy with rollback (scripts/deploy.sh); prod e2e 3/3 on 2 Dec | Agent |
| 2 | All core journeys work on production | PASS (agent part) | e2e 12/12 + axe; prod smoke: chat, planner with map, Sahara offline | Agent |
| 3 | 5 moderated user tests done, task success ≥ 80% | NOT STARTED | Script ready: docs/ops/user-tests.md. Notes go in MSJ-213 | Owner |
| 4 | Pilot: at least 1 real partner per segment used the product for 14 days | NOT STARTED | Segments in MSJ-190; partner metrics (MSJ-197) make the use measurable | Owner (recruit), agent (support) |
| 5 | At least 20 real traveller sessions that end in a saved plan or a request | NOT MEASURED | weekly_metrics + feedback tables are live; the count comes from real traffic, not tests | Real users |
| 6 | Feedback collected and top issues fixed | READY | In-app feedback dialog (MSJ-feedback), weekly metrics job; fixes tracked in Jira | Agent |
| 7 | No open severity-1 bug; security review closed | PASS | docs/security/review-s2.md; no open Bug of priority Highest | Agent |

**Result: not passed.** Conditions 0, 3, 4 and 5 need real people and two owner set-up steps.
The agent cannot produce that evidence, and the level is not raised without it.
