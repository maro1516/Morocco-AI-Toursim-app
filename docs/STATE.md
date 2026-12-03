# STATE — read first, keep under 40 lines

**Current sprint:** 1 (TRL5 → TRL6)  ·  **Updated:** 2026-12-01
**Mode:** autonomous. Human work is deferred and tracked in Jira epic MSJ-95 (ADR-007).

## Live
- https://moroccoaitour.com (Firebase Hosting, ADR-009). Deploy: `npm run build` then
  `firebase deploy --only hosting` with a Hosting Admin service account.
- Supabase `ai` Edge Function deployed (v1). Answers "not_configured" until GEMINI_API_KEY is set (H3).

## Last run (2026-12-01)
- Frontend on Supabase: auth (email), data, favourites, bookings, expenses, audit, admin (MSJ-22/23/3).
- Morocco data: 40 destinations, 12 regions, 50 places (27 landmarks with coordinates).
- AI: one Edge Function + offline guide; chat, itinerary, insights, search, spend analysis (MSJ-5/82/21/24/7/57).
- Maps: shared MapKit (bundled icons, CARTO tiles + attribution, fit-to-route). Landmark map per city.
- Retired stack deleted (MSJ-100); Tailwind compiled, code split (MSJ-104); 0 npm advisories (MSJ-105).
- Fake data removed: payment card, disputes, revenue deltas, social feed, support "ticket", stall auto-creation.
- Receipt scan: upload to private bucket + AI read, manual fallback (MSJ-142). Auth tests (MSJ-143).
- Tests: 82 Vitest + 3 Deno (Edge Function) + 6 browser checks, all passing.

## Notes / pending
- Migration 003 + seed applied 2026-12-01 (40 cities, 50 places, 2 stalls). RLS 003 suite 14/14
  (`supabase/tests/rls_003_test.sql`). Advisor: only GraphQL discoverability warnings (S2-09).
- Free-tier DB hibernates when idle; the first visit wakes it, the app shows bundled data meanwhile.
- Google sign-in needs H14. Live AI check after the key: MSJ-144.

## Human items (Jira, not blocking the tasks above)
H3 MSJ-124 Gemini key · H2 MSJ-123 GitHub link · H14 MSJ-135 Google OAuth · Supabase Auth Site URL = https://moroccoaitour.com

## Key references
- Supabase project: bdketbmewlhnjbdzlkhb (eu-west-1, free plan)
- Firebase project: gen-lang-client-0843107815 · Domain: moroccoaitour.com (Spaceship DNS)
- Jira: moroccosojourn.atlassian.net, project MSJ (map in docs/JIRA.md)

## 1 Dec 2026 (afternoon) — beta feedback (MSJ-152, done)
- Photos: Wikimedia Commons photos of the real places, one per city and landmark (`data/photos.ts`, `data/morocco.json`, DB updated). Credits link to the file page. SmartImage falls back to a theme photo, then a sand gradient.
- Black screen fixed: the hero cross-fades stacked slides on a sand gradient; index.html paints the brand background.
- Maps: `MapBehaviour` in `BaseTiles` (invalidateSize on resize; two-finger pan on touch).
- Planner: works without interests, 25 s AI timeout falls back to the guide, days spread evenly, pre-fill from profile.
- Profiles: migration 007 (profile details); `/profile` page; initials Avatar; Forgot password + NewPasswordModal.
- Assistant: Travel advice / Help & support tabs; `services/support.ts` (11 topics, offline). The footer chat was removed.
- Sahara mode: `/sahara` (trip pack, GPS nearest towns, emergency numbers, tips, checklist). Replaces the fake simulator. Roadmap persisted.
- PWA: PNG icons, manifest + shortcut, install banner (`services/install.ts`); SW v5 precaches all assets (`precache-manifest.json`, ignoreVary). Verified offline on the live site.
- Tests: 92 passing. Human: MSJ-124 (Gemini key), MSJ-153 (email forwarding), MSJ-135 (finish the Google sign-in test).

## 1 Dec 2026 (evening) — SEO + ergonomics (MSJ-145..148 done, MSJ-149/150 in review, MSJ-155 done)
- `npm run build` = vite build + `scripts/prerender.mjs`. It produces 48 static pages: home, /destinations, 40 × /destinations/<slug>, /guides, 3 guides, /privacy, /terms. Each has a unique title, description and canonical, one H1, JSON-LD and a footer. The sitemap is generated at build time with 20 indexable URLs. Destinations without notes are `noindex, follow` (MSJ-154 is writing the notes).
- Shared content: data/guides.json, data/destination_notes.json, data/legal.json (also read by LegalPage). City slugs live in morocco.json; `services/slug.ts` is the client copy.
- Routing: `services/route.ts` (pushState + popstate). Destinations takes `standalone`, `initialCitySlug` and `onCityChange`. `hooks/useDocumentMeta.ts` keeps titles in step.
- Navigation: `services/navigation.ts` (primary + grouped secondary; business tools only for company roles).
- Removed invented ratings and the Trustpilot/Tripadvisor look-alike badges. City cards show photos.

## 1 Dec 2026 (late) — missing features round (MSJ-17/42/78/86/103/67 done; MSJ-113/114/45 progress)
- Saved trips: `SavedTripModal` (view, share, offline, delete with confirm); fake "next trip" card replaced by real data; dashboard retry banner.
- Languages EN/FR/AR (`services/i18n.ts`, `atoms/LanguageSwitcher`), RTL for Arabic; AI asked to answer/write itineraries in the chosen language (`ai` function v2 takes `language`).
- Help topics in `data/faq.json` (3 languages) feed the help chat and the new `/faq` page (pre-rendered, FAQPage JSON-LD). Sitemap 21 URLs.
- AI quota line in the assistant (`atoms/AiQuotaLine`, shown only once the AI has answered); `AI_LIMIT_PER_HOUR` in aiClient must match the function.
- First-visit tips (`OnboardingTips`, after consent). No silent catches in core journeys (`reportError` + visible message).
- Accessibility: gold token #8C6A1C (5:1), `gold-soft` for decoration/dark, `gold-deep` for text on tints; names on icon buttons and inputs.
- `npm run e2e` (scripts/e2e.mjs): 7 journeys + axe; 7/7 and 0 serious issues locally and on the live site. Tests: 115 Vitest passing.

## 1 Dec 2026 (night) — site-audit sprint MSJ-156..171 (epic MSJ-93)
- MSJ-163 Done: no analytics before consent; Playwright consent test.
- MSJ-156 Done: Playwright prod smoke (e2e/prod-smoke.spec.ts); MSJ-179 (Sahara offline cached a redirect) found and fixed.
- Hotfix: HTML/JSON no-cache headers + per-build service-worker version so deploys show at once.
- MSJ-165 Done: real 404 (NotFound + 404.html), rewrites only for app routes; /sahara pre-rendered.
- MSJ-166 Done: sitemap from the page list (scripts/build-sitemap.mjs), lastmod from git, check script.
- MSJ-164 Done: one brand (data/site.json, services/brand.ts); every title ends "| Morocco AI Tour".
- MSJ-159 In progress, blocked on MSJ-129: footer Contact/Privacy links, empty legal identity block.
- MSJ-157 Done: legal pages describe reachable features only; business tools role-gated.
- MSJ-162 Done: privacy legal bases, Gemini paid-tier note, processors + regions, honest CNDP line.
- MSJ-160 In progress, blocked on MSJ-131 (+ deletion test on staging, MSJ-102): terms draft, Cancel request button.
- MSJ-161 Done: 18+ checkbox on booking requests, CHECK constraint (migration 009); no date of birth.
- MSJ-169 Done: content lint in the build; docs/content-gaps.md (0 errors).
- MSJ-158 In progress: captions under photos, /credits; owner runs `npm run photo-credits` for authors/licences.
- MSJ-170 In progress: guide byline + Article JSON-LD; owner runs Google Rich Results Test.
- MSJ-171 Done: advisor CTA, install button only when offered, no install banner on first visit, /planner page.
- MSJ-168 Done: "Plan a trip to <Name>" → /planner?dest=<slug>; advisor pre-filled; plan_from_destination (migration 010).
- MSJ-167 Done: lazy destination map with landmarks and nearest places; Lighthouse mobile median 77 → 77.
- Owner admin migration 008 is in the repo but NOT applied: the owner runs it himself.
- Wave 5 (prod): Playwright 5/5, e2e 8/8, axe 0 serious, 132 unit tests.
- Demo profiles (late night): "View as a profile" for everyone (services/demo.ts, ProfilesPage, DemoBanner); Traveller, Employee, Finance manager, Travel manager, Artisan, Admin. Company tools and previews visible in a demo with a permanent "sample data" banner; writes blocked (DemoWriteBlocked); Admin/Audit consoles stay on the real role. New Business plan & specs page (BusinessPlanPage, admin profile). Preview screens: SampleDataNote, contrast/labels fixed, Team table fits phones, invented "+12% from last month" removed. e2e journey 9; 9/9 on production.

## 2 Dec 2026 (evening) — MSJ-218 approvals (Perk benchmark epic MSJ-217), local only, not pushed
- Migration 20261202000023: manager per employee (`profiles.manager_id`, set by `set_approval_manager`), company
  MAD limit (`company_approval_rules`, default 500), routing trigger, `approval_queue` view, `decide_expense`,
  `decide_expenses` (bulk, skips what the caller may not decide), audit log on every decision. ADR-011.
- Verified on a local Postgres 16 with a Supabase shim, all 19 existing migrations replayed first:
  `supabase/tests/approvals_msj218_test.sql` 34/34. Existing suites unchanged: rls_003 14/14, rls_004 14/14,
  rls_isolation 28/29. Case 21 (bookings) was already failing: it predates the adult-confirmation check (migration 009).
- App: `components/ApprovalInbox.tsx` inside Spend management; swipe and buttons, bulk, finance rules and approvers.
  Vitest 160/160 (11 new, incl. swipe and axe), tsc clean, `npm run build` clean.
- Not done: Playwright e2e on the live site (needs the migration applied and a second test account); translations;
  submitter names in the queue (managers cannot read employee profiles yet).
- To push: migration 20261202000023 has to be applied to Supabase before the app change goes live. Owner to confirm the 500 MAD default.

## 2 Dec 2026 — backlog push to 55% done (101/182)
- Closed as superseded (retired Django/Docker/Cloud Run stack): MSJ-2, 6, 10, 11, 26, 27, 56, 85, 87, epic MSJ-97.
- Verified and closed with production tests (rolled-back SQL, live checks): MSJ-5, 12, 13, 15, 19, 23, 25, 28, 32, 43, 47, 51, 55, 64, 83, 106, 149, 150, 20.
- Built: MSJ-181 AI flag (data/site.json aiEnabled), MSJ-182 UNESCO property+year, MSJ-16 company limits editor, MSJ-61 feedback, MSJ-77 CSV import, MSJ-121 weekly metrics, MSJ-18 profile pictures (avatars bucket), MSJ-40 company invites, MSJ-31 live FX (ExchangeRate-API), MSJ-76 card auto-freeze, MSJ-60 decision notifications, MSJ-39/71 export dialog + PDF report, MSJ-54 group cost split, MSJ-79 A/B framework.
- Ops/docs: MSJ-9 security review (Edge Functions origin-limited, FK indexes, supabase/tests/rls_isolation.sql), MSJ-8 HANDOVER + scripts/deploy.sh, MSJ-112 runbooks, MSJ-120 postmortems, MSJ-151 SEO 100 on 5 pages.
- Migrations 011–019 applied. Edge Functions: ai v3, account v4.
- Open, owner: MSJ-111 alerting (scheduled-task prompt change needs approval; text in docs/ops/uptime-step.md), MSJ-29/45/44 need GitHub (MSJ-123), MSJ-101 gate needs MSJ-124/123.

## 2026-12-03 Preprod environment
- Branch `preprod` (from `evol1`, MSJ-218 included) auto-deploys to https://pp.moroccoaitour.com via `.github/workflows/deploy-preprod.yml`.
- Blocked until the one-time setup in ADR-012 is done (Firebase site `moroccoaitour-pp`, DNS, secret `FIREBASE_SERVICE_ACCOUNT`, Supabase redirect URL).

## 2026-12-03 (night) — TRL 8 qualification (branch `trl8-gate-work`, PR #6 into preprod)
- MSJ-34 VAT report: real expenses, CGI 2026 rules in Postgres (migration 024 `vat_rules`, `expenses.supplier_ice`, view `vat_lines`), CSV; mock screen removed; ExpenseInsights says "VAT on receipts". **Migration 024 NOT applied to production** (needs owner approval); the screen says "not switched on yet" until then.
- MSJ-66 load test on production PASS: 50 users, pages p95 102 ms, data p95 199 ms, AI function 234 ms (docs/ops/load-test.md).
- MSJ-210 SEO: crawl in CI (0 errors, 23 indexable pages, min 306 words); /planner indexable; LCP fixes (direct Wikimedia thumbnails + srcset, preconnect, lazy card map, eager first cards, no first-paint fades, static home hero). Production LCP was 3.2-5.9 s; re-measure after deploy (qualify workflow).
- MSJ-211 UX: 60-screen sweep (scripts/ux-review.mjs): 0 axe serious, 0 overflow; contrast, 44 px targets, WCAG 2.5.3 language names, AI-off wording (`aiKey()`). Open: Arabic/French strings (MSJ-205/206).
- Gates: TRL6 CI now PASS (GitHub linked); TRL8.md evidence pack (MSJ-212); TRL9.md tracker. All agent lines green; the rest is owner work (MSJ-183..188).
- Tests: 194 Vitest, e2e 12/12, SQL VAT 17/17 + approvals 34/34 on local Postgres (`sudo -u postgres bash supabase/tests/run-local.sh <file>`).
- Not possible from this session: deploy (no Firebase credentials), production migrations (approval), artifacts download (network).

## 2026-12-03 (afternoon) — Delight and fast decisions, epic MSJ-237 (branch `delight-p1`, PR #7, stacked on #6)
- Done: MSJ-238 (3 ready-made trips + one-tap planner, form folded), 239 (mood chips), 240 (host voice, docs/brand/voice.md), 241 (Surprise me), 242 (route draws itself + stop pins), 243 (Darija phrase, draft), 244 (postcard), 245 (passport stamps), 246 (sensory lines, draft), 247 (live clock), 248 (hidden gem, migration 025).
- Checks: Vitest 223/223, e2e 13/13 (journey 13: home → itinerary in 2 taps < 30 s), axe 0 serious, CI green on PR #7. Fixed in passing: notification dismiss button had no name.
- Owner (MSJ-233): merge #6 then #7; apply migrations 024 and 025; deploy; proofread data/darija.json; fact-check data/senses.json.
- Analytics: no new event names (DB check constraint); `itinerary_generated.entry` = form | build_now | mood:<id> | trip:<id> | surprise.

## 2026-12-03 Map-AI — epic MSJ-249 (branch `map-ai`, PR into preprod)
- Done: MSJ-250 ask the map (offline, `services/mapQuery.ts`), MSJ-251 tap a city → guide card + "Add to my trip", MSJ-252 trip route (DrawnRoute, StopPins), MSJ-253 mood/season/region filters, MSJ-254 Surprise me (pickSurprise), MSJ-255 `map_query` in the `ai` function (validated against the names the client sends, logged, rate limited), MSJ-256 lazy map, 44 px controls, e2e journey 14.
- Checks: tsc clean, Vitest (new: test/mapQuery.test.ts, test/ExploreMap.test.tsx), Deno tasks_test 4/4, `npm run build` OK, `audit:seo` 0 errors, e2e 14/14 journeys (exit code 1 only from the a11y contrast item below).
- AI stays off in production (`aiEnabled` false): the map answers from the guide and labels it "From our guide". With AI on, answers are labelled "AI suggestion".

### Map-AI needs (outside this lane, not edited)
- Owner: review FR/AR strings for `map.*` (written by the agent, not yet proofread by a native speaker).
- Ops: redeploy the `ai` Edge Function so `map_query` is live (not deployed from this session).
- Pre-existing, not from the map: e2e a11y `color-contrast` (serious) on the planner page after a quick trip (`.bg-white/20` text, journey 13). Blocks the e2e exit code.
- Map tiles are not cached offline; the city list and guide card under the map do work offline.
- No migrations in this branch; no DB objects added.
