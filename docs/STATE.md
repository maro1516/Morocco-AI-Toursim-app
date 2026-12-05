# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-04 (evening)
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com. Deploy = branch → PR into `preprod` (CI test) → PR `preprod` → `master` → deploy-prod.yml
  (tests, build, SEO, Firebase deploy, smoke test, auto-rollback) → `crawl` job (phone crawl of the live site, MSJ-288).
- Live code: master 8cbfc14 (v1.1.0 + audit fixes, site feedback FB-22..36, map quick wins MSJ-258). Rollback point `release/v1.0.1`.
- `preprod` site pp.moroccoaitour.com: Firebase site `moroccoaitour-pp` missing (MSJ-273); its deploy job always fails, CI test still runs.
- Supabase: migrations 001-026 and 030-032 applied (2026-12-04, owner approval). **027-029 (booking, MSJ-259/260) in repo, NOT applied** (owner, MSJ-233). `ai` function v5 (map_query, MSJ-266 limits).
- AI off (`data/site.json`); since 2026-12-04 the app sends no AI request at all while off. Org still on Free plan.

## Last run (2026-12-05, youth epic MSJ-336)
- Built behind flag `youth` (preprod only): MSJ-337/339/340/342/345. 034 written, not applied. Left: MSJ-343, 346, 347.

## Last run (2026-12-04 evening, CI/CD epic MSJ-289) — released to production (PR #28 → preprod, PR #30 → master)
- Environments dev/preprod/prod (ADR-013, docs/ENVIRONMENTS.md); preprod Supabase project `enxrdrnxymkzmdregfly` (free).
- IAM in Postgres (030): permission map, admin-only permissions, admin allow-list = m.chaabani@enim.ac.ma only.
- Business plan in `internal_documents` (031) + editor with history and stale-copy check (032). Business plan and View as admin only.
- E2E journey 9 now asserts visitors can't reach View as / business plan. CI runs SQL suites.
- Human next: MSJ-295 (preprod secrets, Environments, branch protection), MSJ-273 (Firebase preprod site), MSJ-233 (booking migrations 027-029).

## Last run (2026-12-04)
- Shipped: MSJ-266/267/268/272 (PR #13/#14), FB-22..36 (PR #15/#16), crawl fixes (#17-#22: AI calls while off, favicon,
  CSP connect-src for map tiles in the service worker), MSJ-258 (#23/#24). Jira closed with evidence.
- Built, merged to preprod, not applied: 027 partners/listings/calendars (MSJ-259, 22/22), 028+029 request_booking +
  availability_summary (MSJ-260, 17/17, 50-way race → 1 wins).
- 026 (catalogue: Camp type, venue photos, spellings, Historic Town) waits for the owner: MSJ-277/279/281/287 stay open.

## Next tasks (in order)
1. human: run 026 in the Supabase SQL editor (then agent verifies and closes MSJ-277/279/281/287) · MSJ-270 leaked passwords.
2. human: approve 027 → 028 → 029 (apply in this order) before any partner goes live.
3. MSJ-261 expiry + alternatives (pg_cron) · MSJ-262 partner one-tap reply links — backend.
4. MSJ-263 partner inbox · MSJ-264 map availability pins + "Book this route" (uses availability_summary) — frontend.
5. human: Supabase Pro before live bookings (MSJ-134/183) · 3 pilot partners (MSJ-265) · Gemini key (MSJ-124) · MSJ-273.

## Blockers
- Agent cannot apply production migrations (safety check): owner runs them. Live bookings also need Pro + real partners.
- Pre-existing SQL test gaps: rls_003 #1,2,5 (expects seeded cities), rls_isolation #21 (no adult flag). Not caused by 027-029.
- FR/AR strings added 2026-12-04 (map.*, when.*, whereTo.*, senses) need native proofreading (MSJ-207).

## Key references
- Supabase project: bdketbmewlhnjbdzlkhb (eu-west-1, Free plan) · org uddkpruirzlobzalbive
- Firebase project: gen-lang-client-0843107815 · Domain: moroccoaitour.com (Spaceship DNS)
- Jira: moroccosojourn.atlassian.net, project MSJ (map in docs/JIRA.md) · Done transition 51
- Tests: `npx vitest run` · `npm run e2e` · `npm run crawl` · SQL `supabase/tests/run-local.sh <file>` and `booking_race.sh`
  (run as the `postgres` user on a copy of supabase/ outside the home folder)
