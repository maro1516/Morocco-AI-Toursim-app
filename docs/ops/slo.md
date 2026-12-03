# Service levels (MSJ-111)

| Objective | Target (30 days) | How it is measured |
| --- | --- | --- |
| Availability of the public site | 99.5% of checks OK | The daily uptime check (7 routes must answer 200) and Firebase Hosting status |
| Error rate | < 1% of page views produce a client error | `client_errors` count ÷ consented page views (Admin console) |
| Data calls | p95 < 2 s | Supabase API logs |
| AI answers (once switched on) | p95 < 15 s, fallback to the guide on failure | `ai` function logs |

**Monitoring and alerting:** the daily scheduled site audit ("Morocco AI Tour daily site audit", push notifications on)
is to start with an uptime step: fetch the 7 key routes and open its push summary with "ALERT" when any route is not 200.
That prompt change needs the owner's approval (scheduled-task edits are not allowed from an agent session); until
then the audit reads the same pages daily but does not flag failures as an alert. A test push was sent on 2 December 2026.
Firebase and Supabase status pages are linked in `docs/runbooks/incident.md`. A public status page is not needed
before launch; add one if paying customers ask for it.

**Error budget:** 0.5% of a month is about 3.6 hours. If it is spent, pause feature work and fix reliability first.
