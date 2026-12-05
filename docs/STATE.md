# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-05 (UX run + Perk benchmark run)
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com. **`preprod` branch removed (owner decision, #44):** feature branch → PR into `master` →
  deploy-prod.yml (tests, build, SEO, Firebase deploy, smoke, rollback, crawl). Merging to master deploys: the owner merges.
- Live code: master 7ea1cd2 (#42 AI model switch, #44 toasts/menus, #45 revert). Rollback point `release/v1.0.1`.
- Supabase: migrations 001-026, 030-032 applied; **027-029 (booking) in repo, NOT applied** (owner, MSJ-233). AI off.

## Last run (2026-12-05, UX backlog MSJ-93): 11 PRs stacked on #29, none merged (owner merges)
- MSJ-328 (#52): booking modal in brand gold, request wording, partner price only when real; bazaar "Request" button.
- MSJ-329 (#53): first-visit tips wait for a scroll/tap on phones, so the mood chips stay visible.
- MSJ-205 slice 2 (#54): Footer + Bazaar in EN/FR/AR; unbacked claims removed (zero leakage, $3 trees, seller analytics). 388 strings / 49 files left.
- MSJ-209 (#55): /map page, map + list of the same places, linked selection, clusters, rule-based suggestions; e2e 17/17.

## Perk benchmark run (2026-12-05 pm, epic MSJ-217): PR #63 into master, not merged
- MSJ-219..227 in "Spend › Company tools": policy groups, card pause until receipts, per diem/mileage, spend dashboard +
  ERP + scheduled CSV, supplier invoices + duplicates, AI receipts (paid tier only), duty of care, 2FA gate, read-only MCP.
- Migrations 040-047 NOT applied. SQL tests 22+26+24+19+31+10+18+11 all green. Norman (company tools) 8.5/10.

## Next tasks (in order)
0. human: MSJ-352 — apply 040 → 047, merge PR #63, optional switches (runbooks: spend-reports, receipt-ai, mfa-recovery, mcp-connector).
1. human: MSJ-334 merge the stack #29 → #33 → #34 → #37 → #41 → #46 → #48 → #50 → #52 → #53 → #54 → #55 (then agent: prod crawl, close tickets).
2. MSJ-205 next slices: ItineraryGenerator, then corporate screens · human: MSJ-335 Arabic brand name.
3. Data: coordinates for the 23 stays/restaurants/experiences in data/morocco.json so /map can show them (MSJ-209 follow-up).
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
- UX: shots in `docs/ux/shots/<key>/` · `docs/ux/2026-12-05-company-tools-norman-audit.md` · `docs/ux/2026-12-05-norman-audit.md`, `docs/ux/2026-12-05-design-review.md`, `docs/brand/tokens.md`
