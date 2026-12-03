# STATE — read first, keep under 40 lines

**Current sprint:** 3 (TRL7 → TRL8), gate check MSJ-115 in progress  ·  **Updated:** 2026-12-03
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007). Older run notes: git history.

## Live
- https://moroccoaitour.com (Firebase Hosting). Deploy = merge to `master` (deploy-prod.yml: tests, build, SEO, smoke, rollback).
- Release v1.1.0 (2026-12-03): preprod promoted (map MSJ-249). Branch `release/v1.1.0`; rollback point `release/v1.0.1`.
- `preprod` → pp.moroccoaitour.com is blocked: preprod secret `FIREBASE_SERVICE_ACCOUNT` missing (ADR-012). CI `test` runs.
- Supabase: all 25 repo migrations applied in production (checked 2026-12-03). Org still on the **Free** plan.
- AI off (`data/site.json` aiEnabled false). `ai` function answers not_configured until the Gemini key (MSJ-124).

## Last run (2026-12-03 evening)
- MSJ-249 interactive map done (MSJ-250..256): `components/organisms/ExploreMap.tsx`, `services/mapQuery.ts`, task
  `map_query` in the `ai` function. PR #8 merged into preprod; PR #9 preprod → master open (agent merge blocked).
- Audit + plan "Map to booking in 60 seconds": https://claude.ai/artifact/Qbe3fLrroYy7EYGjRQNeuY
- Found: no partner, listing or calendar tables; bookings are free-text `item_name` + date, no partner sees them.
- New epic MSJ-257 (live availability, real-time confirmation): agent tickets MSJ-258..264, human MSJ-265 (under MSJ-95).
- Compute decision: stay on Supabase, Pro ($25/month, checked today) before the first partner takes live bookings;
  no Google Cloud migration now. MSJ-134 is marked done but the org is Free (comment added).

## Next tasks (in order)
1. MSJ-258 map quick wins: starter chips, home "Where to?" card (no Leaflet on home), remembered dates — frontend.
2. MSJ-259 partners, listings, listing_days + RLS (new migration, local tests, list in MSJ-233) — backend.
3. MSJ-260 atomic hold/booking RPC + availability_summary (50 parallel requests → 1 wins) — backend.
4. MSJ-261 expiry + alternatives, MSJ-262 partner reply links, then MSJ-263 partner inbox, MSJ-264 map booking.
5. human: merge PR #9 · upgrade Supabase to Pro (MSJ-134/183) · 3 pilot partners (MSJ-265) · Gemini key (MSJ-124).

## Blockers
- Production promotion of the map: PR #9 needs the owner's merge.
- Live bookings need Supabase Pro (Free pauses after 1 week idle, no backups) and real partners (MSJ-265).
- e2e exits 1 on a pre-existing serious a11y contrast item: planner after a quick trip (`.bg-white/20`, journey 13).
- `map_query` not live until the `ai` Edge Function is redeployed. FR/AR `map.*` strings need native proofreading.

## Key references
- Supabase project: bdketbmewlhnjbdzlkhb (eu-west-1, Free plan) · org uddkpruirzlobzalbive
- Firebase project: gen-lang-client-0843107815 · Domain: moroccoaitour.com (Spaceship DNS)
- Jira: moroccosojourn.atlassian.net, project MSJ (map in docs/JIRA.md) · Done transition 51
- Tests: `npx vitest run` · `npm run e2e` (after `npx vite preview --port 4173`) · Deno `supabase/functions/ai/tasks_test.ts` · SQL `supabase/tests/run-local.sh`
