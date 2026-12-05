# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-05 (UX run)
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com. **`preprod` branch removed (owner decision, #44):** feature branch → PR into `master` →
  deploy-prod.yml (tests, build, SEO, Firebase deploy, smoke, rollback, crawl). Merging to master deploys: the owner merges.
- Live code: master 7ea1cd2 (#42 AI model switch, #44 toasts/menus, #45 revert). Rollback point `release/v1.0.1`.
- Supabase: migrations 001-026, 030-032 applied; **027-029 (booking) in repo, NOT applied** (owner, MSJ-233). AI off.

## Last run (2026-12-05, UX backlog MSJ-93) — 7 PRs stacked on #29, all CI green, none merged
- MSJ-305 (#33): crawl fails on invented prices/ratings/reviews/availability; pattern table `scripts/invented-numbers.mjs`, runs on every PR.
- MSJ-306 (#34): UX definition of done in the PR template + frontend agent; `npm run ux:shots`.
- MSJ-307 + MSJ-311 (#37): Destinations = one list with filters, 12 cards + "Show all", sticky trip bar (29.9 → 5.8 phone screens); trip shared by cards and map.
- MSJ-308 (#41): basket → "Requests" (request wording, sign-in + 18+, sends booking requests, next steps). MSJ-309 (#46): assistant label, scroll cues, nav order.
- MSJ-310 + MSJ-327 (#48): design review 6.4 → 7.0, tokens (`.btn-primary`, `.btn-secondary`, `.link`), one logo, no fake AI auto-fill.
- MSJ-205 slice 1 (#50): Sahara mode, destination modal, bell, toasts in EN/FR/AR; ratchet test (438 strings left in 52 files). Norman score 5 → 7/10.

## Next tasks (in order)
1. human: MSJ-334 merge the UX stack #29 → #33 → #34 → #37 → #41 → #46 → #48 → #50 (then agent: prod crawl, close tickets).
2. MSJ-328 booking modal tokens + request wording · MSJ-329 coach mark off the mood chips — frontend.
3. MSJ-205 next slices (Footer, Bazaar, ItineraryGenerator, then corporate) · human: MSJ-335 Arabic brand name.
4. MSJ-209 Explore map with side list (plan in its Jira comment; reuses `services/cityFilters.ts`).
5. human: approve 027 → 028 → 029 (MSJ-233); run 026; Supabase Pro + pilots before live bookings (MSJ-134/183/265).

## Blockers
- Agents cannot merge to master (production) nor apply production migrations: owner does both.
- Pre-existing SQL test gaps: rls_003 #1,2,5, rls_isolation #21. FR/AR strings need a native read (MSJ-207).

## Key references
- Supabase project: bdketbmewlhnjbdzlkhb (eu-west-1, Free plan) · org uddkpruirzlobzalbive
- Firebase project: gen-lang-client-0843107815 · Domain: moroccoaitour.com (Spaceship DNS)
- Jira: moroccosojourn.atlassian.net, project MSJ (map in docs/JIRA.md) · Done transition 51
- Tests: `npx vitest run` · `npm run e2e` · `npm run crawl` · SQL `supabase/tests/run-local.sh <file>` and `booking_race.sh`
  (run as the `postgres` user on a copy of supabase/ outside the home folder)
- UX: `docs/ux/2026-12-05-norman-audit.md`, `docs/ux/2026-12-05-design-review.md`, `docs/brand/tokens.md`
