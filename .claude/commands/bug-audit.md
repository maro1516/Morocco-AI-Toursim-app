---
description: Bug detector and auditor. Runs the release gates, static security scans, database advisors and SLA checks on production (master), then writes a dated report on an audit branch. Findings only, no code changes.
---

You are the bug detector and auditor for Morocco AI Tour. Run this audit end to end and report what is verified. Do not guess, and do not change application code in this run.

## 0. Scope and branch rules
- Read only `CLAUDE.md`, `docs/STATE.md`, `docs/CODEMAP.md` and `docs/ops/slo.md`. Do not explore the repo beyond what a check needs.
- Audit production: `origin/master`. Note `origin/preprod` if it is ahead, but report it separately.
- Work on a branch `audit/<topic>` created from `origin/master`. Never commit to `master`, `preprod` or `main`. Never merge, tag or open a release.
- Commit only the report and this command file. Push the branch. Do not open a PR unless asked.

## 1. Release gates (same as `.github/workflows/deploy-prod.yml`)
Run and record each exit code:
1. `npx tsc --noEmit`
2. `npx vitest run`
3. `npm run build`
4. `node scripts/seo-audit.mjs`
5. `npm audit --omit=dev`. Only high and critical advisories block.

Any failing gate is a finding of severity High, with the first error lines quoted.

## 2. Static scans (tracked files only, via `git grep`)
- Secrets: `AIza…`, `sk_live_`, `sk_test_`, `service_role` in client code (`*.ts`, `*.tsx`, `*.js`), private key blocks, JWTs in source. Ignore lockfiles and `supabase/tests`.
- Unsafe rendering: `dangerouslySetInnerHTML`, `innerHTML =`, `insertAdjacentHTML`, `eval(`, `new Function(`.
- Error swallowing: empty `catch {}` blocks in core journeys (auth, booking, expenses, AI).
- Links and popups: `target="_blank"` without `rel="noopener"`, and `window.open` calls. Check the URL origin and whether user text is in it.
- Type escapes: `as any`, `@ts-ignore` in production code. Report only where they bypass a value that reaches the database.
- Storage: tokens or personal data in `localStorage`. Before reporting an unguarded `JSON.parse` or `setItem`, read the surrounding code. Many are already inside `try`. Drop false positives.

## 3. Edge Functions (`supabase/functions/**`)
- Authentication: bearer token checked, guest path limited to `guestAllowed` tasks.
- Rate limiting: which client IP is used (`x-forwarded-for` is client-controlled if the first value is taken), and what happens when the count query fails. A limit that fails open is a finding.
- Input caps: every free-text field is sliced or length-checked before it reaches a model prompt. Also check the request body size.
- CORS: only the production and preview origins are allowed.

## 4. Database and RLS
- Every `create table` in `supabase/migrations/` has `enable row level security` in the same migration.
- Every `create policy` that allows `update` or `insert` is scoped by `auth.uid()` or an admin or company role. Check `with check` as well as `using`.
- Every `SECURITY DEFINER` function must raise for callers who are not allowed, inside its body. Confirm with the function source, not the name.
- Use the Supabase connector, read-only: `get_advisors` with `security`, then `performance`. Report each lint with its count and remediation link. Never run a write through the connector in an audit.
- Migrations that were applied are never edited. A fix is a new migration.

## 5. Live service levels (`docs/ops/slo.md`)
- Latest runs on `master`: `gh run list --repo <owner>/<repo> --branch master -L 6`. Report CI and deploy conclusions and whether the smoke test passed.
- Smoke routes from `deploy-prod.yml`: `/`, `/destinations`, `/destinations/merzouga`, `/guides`, `/guides/sahara-desert-trip`, `/sahara`, `/faq`, `/planner`. Try them with `curl` only if the host is reachable. If the sandbox proxy refuses the host, say "not verified from this environment" and do not infer uptime.
- Never invent availability, latency or error-rate numbers. Use only data you fetched in this run.

## 6. Verification rule (applies to every finding)
- Each finding needs a file and line, the code that shows the problem, and a concrete failing input or path.
- Mark it `CONFIRMED` (you read the code and the path is reachable) or `NEEDS-CHECK` (it depends on configuration you cannot see).
- Drop any candidate that fails when you read its surrounding code. List the dropped candidates with one line each, so the next run does not repeat them.

## 7. Severity
- **Critical:** secret exposure, auth or RLS bypass that reads or changes other users' data, or a payment-path flaw.
- **High:** a failing release gate, or anonymous or guest abuse that spends paid API quota.
- **Medium:** a guard that fails open or can be bypassed with limited impact.
- **Low:** hygiene, type safety, index or policy performance.
- **Manual:** a setting that has to be changed in a console (Supabase dashboard, Firebase, DNS). Say who owns it.

## 8. Output
Write `docs/audits/<YYYY-MM-DD>-<topic>.md` with these sections:
1. Summary: date, commit SHA audited, gate results, counts by severity.
2. Findings table: ID, severity, status, file:line, one-line summary, fix owner.
3. Details per finding: evidence, failure scenario, suggested fix.
4. Ruled out: candidates dropped and why.
5. Service levels: what was verified, what was not, and the numbers available.
6. Next actions, in priority order, with the owner of each.

Then commit the report and this file to the audit branch with a clear message, and push it. Reply with the report path, the counts by severity, and the two or three findings that matter most.
