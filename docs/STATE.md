# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-05 (UX run)
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com. **`preprod` branch removed (owner decision, #44):** feature branch → PR into `master` →
  deploy-prod.yml (tests, build, SEO, Firebase deploy, smoke, rollback, crawl). Merging to master deploys: the owner merges.
- Live code: master c47ac6d (2026-12-05: UX stack #29–#56 incl. /map, Arabic brand جول). Rollback point `release/v1.0.1`.
- Supabase: migrations 001-026, 030-032 applied; **027-029 (booking) in repo, NOT applied** (owner, MSJ-233). AI off.

## Last run (2026-12-05, UX backlog MSJ-93): all in production
- Released #52–#56 on owner instruction, in order; prod deploys 076ecb5 and c47ac6d passed (tests, deploy, smoke, crawl).
- MSJ-328 booking modal · MSJ-329 phone coach mark · MSJ-209 /map page · MSJ-335 Arabic brand جول: Terminé.
- Earlier today, now live and Terminé: MSJ-305/306/307/308/309/310/311/327. MSJ-205: 2 slices live, 388 strings / 49 files left.

## Next tasks (in order)
1. MSJ-205 next slices: ItineraryGenerator, then corporate screens (frontend).
2. Data: coordinates for the 23 stays/restaurants/experiences in data/morocco.json so /map shows them (MSJ-209 follow-up).
3. Bug to file: on phones the assistant button covers the feedback dialog's Send button.
4. human: approve 027 → 028 → 029 (MSJ-233); run 026; Supabase Pro + pilots before live bookings (MSJ-134/183/265).

## Blockers
- Agents cannot merge to master (production) nor apply production migrations: owner does both.
- Pre-existing SQL test gaps: rls_003 #1,2,5, rls_isolation #21. FR/AR strings need a native read (MSJ-207).

## Key references
- Supabase project: bdketbmewlhnjbdzlkhb (eu-west-1, Free plan) · org uddkpruirzlobzalbive
- Firebase project: gen-lang-client-0843107815 · Domain: moroccoaitour.com (Spaceship DNS)
- Jira: moroccosojourn.atlassian.net, project MSJ (map in docs/JIRA.md) · Done transition 51
- Tests: `npx vitest run` · `npm run e2e` · `npm run crawl` · SQL `supabase/tests/run-local.sh <file>` and `booking_race.sh`
  (run as the `postgres` user on a copy of supabase/ outside the home folder)
- UX: shots in `docs/ux/shots/<key>/` · `docs/ux/2026-12-05-norman-audit.md`, `docs/ux/2026-12-05-design-review.md`, `docs/brand/tokens.md`
