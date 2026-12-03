# Incidents and postmortems (MSJ-120)

- Every incident gets a file here named `<YYYY-MM-DD>-<short-name>.md`, started from `TEMPLATE.md` as soon as it is
  noticed (see `docs/runbooks/incident.md`).
- S1 and S2 incidents get a finished postmortem within 48 hours and a linked Jira Bug for each action.
- Review open actions once a week with the weekly metrics (Admin console).

## Log
| Date | Title | Severity | Jira |
| --- | --- | --- | --- |
| 2026-12-01 | Sahara offline page cached a redirect (found by the smoke tests before users reported it) | S3 | MSJ-179 |
