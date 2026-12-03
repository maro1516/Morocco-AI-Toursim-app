# Gate check TRL 8: complete system qualified in its real environment (MSJ-212) — 3 December 2026

TRL 8 means the finished system has been qualified through test and demonstration on production, and real users and
partners have used it. A line passes on evidence only. "Agent" lines are produced by tests; "Owner" lines need a
person, an account or money, and are tracked in the HUMAN epics MSJ-183 to MSJ-188.

| # | Condition (MSJ-212 + BACKLOG S3 gate) | Status | Evidence / what is missing | Who |
| --- | --- | --- | --- | --- |
| 1 | TRL 7 passed | NOT YET | docs/gates/TRL7.md: needs real users and partners (MSJ-213, MSJ-187) | Owner |
| 2 | All journeys pass end to end | PASS (build) · prod after deploy | e2e 12/12 + axe 0 serious on the 3 Dec build; production 9/9 on 2 Dec (STATE.md). Re-run on production after the next deploy: `E2E_BASE=https://moroccoaitour.com npm run e2e` | Agent |
| 3 | Load test meets target (50 users, p95 < 2 s data, < 15 s AI) | PASS | docs/ops/load-test.md: pages p95 102 ms, data p95 199 ms, AI function 234 ms (AI answer itself once MSJ-184 B1) | Agent |
| 4 | Security review closed; advisors clean or justified | PASS | docs/security/review-s2.md; 3 Dec advisors: 11 SECURITY DEFINER RPCs, each checks rights inside (admin-only or approval rules, verified function by function); leaked-password protection needs Supabase Pro (MSJ-183 A2) | Agent |
| 5 | Custom domain, TLS, security headers | PASS | MSJ-28 (managed TLS), MSJ-12 (CSP, HSTS preload, XFO, nosniff, Referrer, Permissions, COOP) | Agent |
| 6 | SEO and UX reviews closed | PASS except LCP | docs/ops/seo-review-trl8.md (SEO 100, a11y ≥ 98, 0 crawl errors; LCP fixes shipped, to measure after deploy); docs/ops/ux-review-trl8.md (all severity 1-2 fixed except Arabic/French translation, ticketed MSJ-205/206) | Agent |
| 7 | SLOs defined, monitoring and alerting live | PARTIAL | docs/ops/slo.md; daily audit runs (MSJ-118). The "ALERT" uptime step needs the owner to approve the scheduled-task change (MSJ-183 A7, text in docs/ops/uptime-step.md) | Owner (1 step) |
| 8 | SLOs met for 30 days | NOT STARTED | The 30-day window starts once #7 is complete | Calendar |
| 9 | Runbooks: incident, rollback, key rotation, breach | PASS | docs/runbooks/ (MSJ-112) | Agent |
| 10 | Incident drill done | PARTIAL | Exercised in code: AI unavailable → guide fallback (e2e 3), database asleep → bundled data, deploy smoke-test with automatic rollback (scripts/deploy.sh). A live rollback drill needs deploy access from the agent session or the owner (MSJ-183) | Owner + agent |
| 11 | Backups restored once | NOT YET | Needs Supabase Pro (MSJ-183 A2); drill steps in docs/runbooks/rollback.md | Owner (payment) |
| 12 | Legal pages, consent, export and deletion; CNDP reference | PARTIAL | Pages, consent, data export, account deletion live (MSJ-64); counsel review and CNDP filing are MSJ-185 C2/C3; legal identity MSJ-185 C1 | Owner |
| 13 | A real payment completes end to end and is refunded | NOT YET | Revenue model, provider, live test: MSJ-186 D1-D6. Payments module is built only after the provider is chosen (ADR-005) | Owner, then agent |
| 14 | Support channel live with a stated reply time | PARTIAL | FAQ (EN/FR/AR), in-app help, feedback form live; channel and reply time MSJ-183 A5 / MSJ-187 E2 | Owner |
| 15 | Real partners and users used the product (pilot) | NOT STARTED | MSJ-213 (5 user tests, script docs/ops/user-tests.md), MSJ-187 E1 (beta) | Owner |
| 16 | Finance features use real rules, no invented figures | PASS (code) · DB step pending | VAT report from real expenses with CGI 2026 rules (MSJ-34); needs migration 024 applied to production (owner approval) | Owner (1 step) |

**Result: not passed.** Every agent-checkable line is green or waits only for a deploy to be re-measured.
The remaining lines need owner actions (accounts, money, legal, real people), all listed in MSJ-183 to MSJ-188,
and the 30-day SLO window. The level is not raised before every line has evidence.
