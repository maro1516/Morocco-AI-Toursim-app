# Load test — production (MSJ-66, BACKLOG S3-07)

**Date:** 3 December 2026, 01:38 UTC · **Target:** https://moroccoaitour.com + Supabase `bdketbmewlhnjbdzlkhb`
**Tool:** k6 (`scripts/load/k6-trl8.js`), run from GitHub Actions (`.github/workflows/qualify.yml`, run 47012780009).

## Acceptance (S3-07): 50 concurrent users; p95 < 2 s for page and data calls, < 15 s for AI calls → **PASS**

| Measure | Result | Target | Pass |
| --- | --- | --- | --- |
| Concurrent users | 50 (ramp 20 s, hold 60 s, ramp down 10 s) | 50 | ✓ |
| Page loads (HTML, 9 public pages) | p95 **102 ms** (median 62 ms, max 355 ms) | < 2 s | ✓ |
| Data calls (Supabase REST: cities, places) | p95 **199 ms** (median 151 ms, max 629 ms) | < 2 s | ✓ |
| AI function round trip (`ai`, guest chat) | p95 **234 ms** | < 15 s | ✓ (see note) |
| Checks passed | 1,838 / 1,838 (100 %) | > 99 % | ✓ |
| Requests | 1,839 in 94 s (19.5/s); 923 user iterations | | |
| Failed requests | 10 (0.54 %): all are the AI calls answering 503 `not_configured` (expected, see note) | | |
| Data downloaded | 4.6 MB | < Spark quota | ✓ |

**Note on AI:** the Gemini key is not set yet (MSJ-124), so the `ai` function answers `503 not_configured` after its
checks (CORS, JSON, task, guest rules). The 234 ms is the function's own overhead, not a model answer. Once the key is
set, re-run the workflow (Actions → Qualify production → Run workflow, "load" ticked): the scenario sends 10 guest chat
calls, which the guest limit (20/hour) keeps cheap. The fallback to the offline guide is covered by e2e journey 3.

## Method and safeguards
- Free plans: Firebase Spark allows about 360 MB/day of hosting downloads. The test fetches compressed HTML only
  (no images, scripts or styles) and stays near 5 MB. Do not raise users or duration without checking the quota.
- The free Supabase database sleeps when idle; the test wakes it first so the cold start is not counted.
- Only public, read-only endpoints are called; no account is created and nothing is written.

## Not covered yet
- Peak-season load above 50 users: re-run with a higher target once on paid plans (Supabase Pro, MSJ-134), since the
  free plans' limits, not the code, would set the ceiling.
- Signed-in journeys under load (needs test accounts on a staging project, MSJ-102).
