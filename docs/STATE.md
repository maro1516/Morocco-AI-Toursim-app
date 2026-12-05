# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-05 (Perk benchmark run)
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com. **`preprod` branch removed (owner decision, #44):** feature branch → PR into `master` →
  deploy-prod.yml (tests, build, SEO, Firebase deploy, smoke, rollback, crawl). Merging to master deploys: the owner merges.
- Live code: master 7ea1cd2 (#42 AI model switch, #44 toasts/menus, #45 revert). Rollback point `release/v1.0.1`.
- Supabase: migrations 001-026, 030-032 applied; **027-029 (booking) in repo, NOT applied** (owner, MSJ-233). AI off.

## Last run (2026-12-05 pm, Perk benchmark epic MSJ-217) — one PR into master, CI to check, not merged
- MSJ-219..227 built on `feat/MSJ-217-perk-business-tools`: Company tools hub (Spend › Company tools, lazy) with policy groups +
  blocked places, card charges + pause until receipts, trips/per diem/mileage, spend dashboard + ERP codes + scheduled CSV
  (Edge fn spend-report), supplier invoices + duplicate warnings, AI receipt reading (paid tier only), duty of care,
  TOTP 2FA gate for admin/finance (safe switch), read-only MCP server + OAuth consent page. MSJ-218 verified (34/34) + tap/format fixes.
- Migrations 040-047 NOT applied (owner). SQL: 219 22/22, 220 26/26, 221 24/24, 222 19/19, 223 31/31, 225 10/10, 226 18/18, 227 11/11.
- Norman audit company tools 8.5/10 (`docs/ux/2026-12-05-company-tools-norman-audit.md`); 482 Vitest, build OK.
- Earlier today: UX stack #29 → #50 (Norman site 5 → 7/10), see git history.

## Next tasks (in order)
0. human: review/merge the MSJ-217 PR; apply migrations 040 → 047 in order (preprod first); set-up steps in
   docs/runbooks (spend-reports, receipt-ai, mfa-recovery, mcp-connector, mileage-routing). Jira tickets under MSJ-95.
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
- UX: `docs/ux/2026-12-05-company-tools-norman-audit.md`, `docs/ux/2026-12-05-norman-audit.md`, `docs/ux/2026-12-05-design-review.md`, `docs/brand/tokens.md`
