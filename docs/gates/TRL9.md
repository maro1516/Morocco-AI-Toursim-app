# Gate check TRL 9: proven in operation (BACKLOG S4-08) — tracker, 3 December 2026

TRL 9 is proven over time, not built: at least 30 consecutive days in production with paying customers.
The clock starts the day TRL 8 passes (docs/gates/TRL8.md). This file is the evidence pack; fill it as the days pass.

| # | Condition | How it is measured (already in place) | Status |
| --- | --- | --- | --- |
| 1 | TRL 8 passed | docs/gates/TRL8.md | NOT YET |
| 2 | ≥ 30 consecutive days in production with paying customers | `weekly_metrics` (confirmed requests, amount in MAD) + payment provider dashboard | Clock not started (needs payments, MSJ-186) |
| 3 | Customer target met (number of paying customers in 30 days) | Target set by the owner (MSJ-187 E7), written in STATE.md | Target not set |
| 4 | Availability ≥ 99.5 % over the window | Daily audit uptime step (docs/ops/slo.md, MSJ-183 A7) | Alert step not approved yet |
| 5 | Error rate < 1 % of page views | `client_errors` ÷ consented page views (Admin console) | Measuring |
| 6 | Every severity-1 incident has a postmortem within 48 h | docs/ops/postmortems/ (MSJ-120) | Ready (1 incident logged, MSJ-179) |
| 7 | Defect inflow falling week on week | Jira Bugs created per week + daily audit tickets | Ready |
| 8 | Cost per active user vs revenue per user | `ai_cost_summary` + `weekly_metrics` (MSJ-114, MSJ-121); needs the token price (MSJ-184 B2/B3) | Ready once priced |
| 9 | Weekly reports: activation, conversion, retention, unit economics | `weekly_metrics` (MSJ-121), four reports | Ready |

**Agent work for TRL 9 is complete:** measurement, reports, incident process, daily audit and runbooks exist and are tested.
What remains is calendar time with paying customers, which only starts after the owner items for TRL 7 and TRL 8.
