# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-05 (UX run + Perk benchmark)
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com. **`preprod` branch removed (owner decision, #44):** feature branch → PR into `master` →
  deploy-prod.yml (tests, build, SEO, Firebase deploy, smoke, rollback, crawl). Merging to master deploys: the owner merges.
- Live code: master 11c5800 (stack merged, Arabic brand جول, /map, feedback fix, MSJ-205 slice 3). Rollback point `release/v1.0.1`.
- Supabase: migrations 001-032 and 040-047 applied (040-047 by owner's order 2026-12-05); 033 not applied. AI off.

## Last run (2026-12-05, UX backlog MSJ-93): stack merged and deployed by owner's order
- Merged + live: MSJ-305..311, 327-329 (stack), MSJ-209 /map page, MSJ-335 Arabic brand جول.
- MSJ-351 (#60): feedback/About/Host dialogs render in document.body, so "Send" is no longer covered by the assistant button.
- MSJ-205 slice 3 (#62): planner, roadmap and Bazaar in EN/FR/AR. Slice 2 had translated BazaarSection, which was dead code: deleted;
  BrowseStalls is the live Bazaar (no sample fallback, no invented quote/address). Route estimate read-only; business hours set stops/day.

## Perk benchmark (epic MSJ-217, PR #63, merged by owner's order): Spend › Company tools
- MSJ-219..227: policy groups, card pause until receipts, per diem/mileage, spend dashboard + ERP + scheduled CSV, invoices +
  duplicates, AI receipts (paid tier only), duty of care, 2FA gate (off until switched), read-only MCP. Owner switches: MSJ-352.

## Last run (2026-12-05, youth epic MSJ-336)
- Built behind flag `youth` (preprod only): MSJ-337/339/340/342/345. 034 written, not applied. Left: MSJ-343, 346, 347.

## Next tasks (in order)
1. MSJ-205: remaining hard-coded strings (corporate screens; run `node scripts/hardcoded-strings.mjs`), then close the ticket.
2. Data: coordinates for the 23 stays/restaurants/experiences in data/morocco.json so /map shows them (MSJ-209 follow-up).
3. human: MSJ-353 decide on the 2 sample stalls in prod `stalls` (Atlas Ceramics, Berber Weavers; shown as real partners).
4. human: MSJ-352 switches (2FA, Resend, OAuth server, paid Gemini) · Supabase Pro + pilots before live bookings (MSJ-134/183/265).

## Blockers
- Agents merge to master only on the owner's explicit order; production migrations are the owner's.
- Pre-existing SQL test gaps: rls_003 #1,2,5, rls_isolation #21. FR/AR strings need a native read (MSJ-207).

## Key references
- Supabase project: bdketbmewlhnjbdzlkhb (eu-west-1, Free plan) · org uddkpruirzlobzalbive
- Firebase project: gen-lang-client-0843107815 · Domain: moroccoaitour.com (Spaceship DNS)
- Jira: moroccosojourn.atlassian.net, project MSJ (map in docs/JIRA.md) · Done transition 51
- Tests: `npx vitest run` · `deno test --no-prompt --no-lock --allow-env supabase/functions/ai` (CI `test` job, MSJ-489) · `npm run e2e` · `npm run crawl` · SQL `supabase/tests/run-local.sh <file>` and `booking_race.sh`
  (run as the `postgres` user on a copy of supabase/ outside the home folder)
- UX: shots in `docs/ux/shots/<key>/` · `docs/ux/2026-12-05-company-tools-norman-audit.md` · `docs/ux/2026-12-05-norman-audit.md`, `docs/ux/2026-12-05-design-review.md`, `docs/brand/tokens.md`
