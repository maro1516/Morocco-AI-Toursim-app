# BACKLOG — four sprints, one TRL step each

The only task list. Format: `- [ ] **ID** title — owner · deps · accept`.
`human:` = needs Marouane (accounts, money, legal, real users). Agents stop and ask.
Tick with `— evidence: <one line>` only after qa-engineer confirms.

**Pace.** Agent work per sprint fits in one 1-3 hour session. Three things run on calendar time
and cannot be compressed by agents: payment onboarding, the CNDP filing, and real users
(a 7-day beta for TRL7, a 30-day operating window for TRL9). They start in the long-lead track
on day one, so they finish in time for the sprints that need them.

| Sprint | TRL step | Agent session | Calendar wait in the gate |
| --- | --- | --- | --- |
| 1 | 5 → 6, demonstrated in a relevant environment | ~3 h | none |
| 2 | 6 → 7, prototype in the operational environment | ~3 h | 7-day closed beta |
| 3 | 7 → 8, system complete and qualified | ~3 h | payment provider live, CNDP filed |
| 4 | 8 → 9, proven in operation | ~30 min/day | 30 days with paying customers |

---

## Human work — deferred, tracked in Jira epic MSJ-95 (see `docs/JIRA.md`)

Agents never wait on these mid-sprint. Each is due at the latest gate that needs it; until then
the workaround applies. Marouane is only interrupted for a blocking payment (CLAUDE.md rule 10).

| Due gate | Items (Jira) | Workaround until then |
| --- | --- | --- |
| TRL6 | H1 Lovable import (MSJ-122), H2 GitHub link (MSJ-123), H3 Gemini key (MSJ-124) | Backend built directly in Supabase; functions answer "AI not configured"; tests mock Gemini |
| TRL7 | H4 Gemini paid billing (MSJ-125), H5 beta users (MSJ-126) | Free tier with test data only |
| TRL8 | H6-H17: revenue model, payment provider, legal entity, CNDP, counsel, domain, Lovable Pro, Supabase Pro, Google sign-in, email provider, support channel, live payment test | Email sign-in; provider-agnostic payments with sandbox adapter; Lovable subdomain; free Supabase; drafted legal docs |

Trade-off accepted (ADR-007): payment onboarding starts in Sprint 3, so its lead time (CMI: weeks)
adds to the TRL8 date. A merchant of record or the affiliate model shortens it.

---

## Sprint 1 — TRL5 → TRL6: one stack, live on a staging URL

**Gate (TRL6):** on the Lovable staging URL, backed by Supabase:
1. A new user signs up (email or Google) and signs in.
2. They generate an itinerary (Gemini via an Edge Function) and save it.
3. They book an activity and file an expense with a receipt upload.
4. A second user cannot see any of it (`rls_isolation_test.sql` all PASS).
5. No Express, Django or Firebase code remains; CI is green.

- [x] **S1-01** Restore Supabase, apply core schema with RLS and guards — owner: backend-engineer · deps: none · accept: advisors clean except documented GraphQL notes; isolation test passes — evidence: migrations 001+002 applied 2026-11-08; 29/29 checks passed
- [ ] **S1-02/03/13** human: H1 Lovable import (MSJ-122), H2 GitHub link (MSJ-123), H3 Gemini key (MSJ-124) — deferred to the TRL6 gate; not blocking the tasks below
- [ ] **S1-04** Supabase Auth: email provider; site URL and redirect URLs for the Lovable preview domain (Google sign-in deferred to TRL8, MSJ-4) — owner: devops-sre · deps: none · accept: sign-up and sign-in work on staging
- [ ] **S1-05** Add `services/supabase.ts` client and replace `AuthModal` + `useAuth` with Supabase Auth — owner: frontend-engineer · deps: S1-04 · accept: session survives reload; sign-out clears it
- [ ] **S1-06** Replace `dataService`, `storageService`, `apiService`, `mockDataService` with typed repositories over supabase-js (bookings, expenses, cards, itineraries, audit, stalls, policies, notifications); receipts upload to `receipts/<uid>/` — owner: frontend-engineer · deps: S1-05 · accept: every CODEMAP row marked S1-06 is rewired; no `fetch('/api')` or Firebase import left
- [ ] **S1-07** Edge Functions for every AI feature: itinerary, assistant, chat, city insights/places/details/search, route, spending analysis, receipt OCR that really reads the uploaded image. Each verifies the JWT, rate-limits via `ai_usage`, uses one model config, returns structured errors — owner: backend-engineer · deps: none (without H3 the functions answer "AI not configured") · accept: each function answers a valid call and rejects an unsigned one; limit returns 429
- [ ] **S1-08** Replace the WebSocket client in `NotificationProvider` with Supabase Realtime on `notifications` — owner: frontend-engineer · deps: S1-05 · accept: an admin-inserted row appears live; non-admins cannot insert
- [ ] **S1-09** Seed `stalls` (and cities if moved to the database) from `constants.tsx` — owner: backend-engineer · deps: S1-01 · accept: directory renders from the database
- [ ] **S1-10** Delete the retired stack: `server.ts`, `backend/`, `services/firebase.ts`, `firestore.rules`, `firebase*.json`, Docker/nginx/`app.yaml`/`netlify.toml`, `metadata.json`, `*.cjs` scripts, superseded docs; drop unused packages — owner: cto · deps: S1-06, S1-07, S1-08 · accept: build passes; `grep -ri firebase` finds nothing in source
- [ ] **S1-11** Extend the isolation test to storage (receipts) and run it in CI against staging — owner: qa-engineer · deps: S1-06 · accept: test in CI, all PASS
- [x] **S1-12** GitHub Actions: tsc, vitest, build on every push — owner: devops-sre · deps: H2 (write the workflow now, it runs once GitHub is linked) · accept: green badge on main — evidence: CI green on master (47003522409) and preprod (47005204678), 2026-12-03
- [ ] **S1-14** Update tests for the new data layer; keep all passing — owner: qa-engineer · deps: S1-06 · accept: suite passes, no network calls in unit tests
- [ ] **S1-15** `/gate-check 1` — owner: qa-engineer → ceo · deps: all above · accept: `docs/gates/TRL6.md` all PASS, signed

## Sprint 2 — TRL6 → TRL7: production infrastructure, real friendly users

**Gate (TRL7):** a production environment (separate from staging) runs with 5-10 invited beta
users for 7 consecutive days; error tracking live; zero open P1; Supabase security advisors
clean or justified; E2E tests for the 5 core journeys pass in CI; main JS chunk under 500 KB.

- [ ] **S2-01** Separate staging and production (second Supabase project or branching) — owner: devops-sre · deps: S1-15 · accept: two environments, migrations applied to both from the repo
- [ ] **S2-02** Error tracking for the frontend and Edge Functions; structured logs — owner: devops-sre · deps: S2-01 · accept: a thrown test error appears in the tracker with user and release
- [ ] **S2-03** Remove silent catches; visible error states; offline suggestions labelled as such; replace the `innerHTML` banner in Footer — owner: frontend-engineer · deps: S1-15 · accept: no empty catch blocks; AI failure shows a message
- [ ] **S2-04** Real dashboard figures from SQL views or RPCs (totals, compliance rate, savings) — owner: backend-engineer · deps: S1-15 · accept: no hardcoded numbers; figures match a manual query
- [ ] **S2-05** Compute `is_compliant` in Postgres from `travel_policies` — owner: backend-engineer · deps: S2-04 · accept: a claim over the hotel cap is flagged regardless of the client
- [ ] **S2-06** Tailwind compiled at build time (not the CDN); route-level code splitting; generated Supabase types replace `any` in services — owner: frontend-engineer · deps: S1-15 · accept: main chunk < 500 KB; zero `any` in `services/`
- [ ] **S2-07** Dependencies: zero high/critical advisories — owner: security-engineer · deps: S1-10 · accept: `npm audit --omit=dev` clean
- [ ] **S2-08** Playwright E2E for the 5 core journeys, in CI against staging — owner: qa-engineer · deps: S2-01 · accept: all 5 pass in CI
- [ ] **S2-09** Security review: advisors, storage policies, rate limits, OWASP ASVS L1 checklist; decide on disabling GraphQL (unused) to clear its warnings — owner: security-engineer · deps: S2-07 · accept: `docs/security/review-s2.md`, no open high findings
- [ ] **S2-10** Accessibility: WCAG 2.1 AA on the 5 journeys — owner: frontend-engineer · deps: S2-06 · accept: axe shows no serious issues
- [ ] **S2-11** Company onboarding: admin creates a company, invites employees by email, assigns manager roles — owner: backend-engineer + frontend-engineer · deps: S1-15 · accept: invited user lands in the right company with the right role
- [ ] **S2-12** Prepare the beta (invite text, onboarding guide, feedback form); the run itself is H5 (MSJ-126) — owner: customer-success · deps: S2-02, S2-08 · accept: kit ready; 5+ active users once H5 runs
- [ ] **S2-13** Product analytics with consent — owner: growth-marketer + cco-dpo · deps: S2-01 · accept: activation per journey visible; no tracking before consent
- [ ] **S2-14** Language decision (FR/EN/AR) and i18n framework for the 5 journeys — owner: cpo · deps: none · accept: decision recorded; strings externalised
- [ ] **S2-15** `/gate-check 2` — owner: qa-engineer → ceo · accept: `docs/gates/TRL7.md` all PASS

## Sprint 3 — TRL7 → TRL8: complete, qualified, ready to charge

**Gate (TRL8):** on production: full regression and E2E pass; a real payment completes end to
end and is refunded; privacy policy, terms and cookie consent live, with the CNDP receipt
reference; paid Supabase plan with backups and one successful restore drill; custom domain with
TLS and security headers; SLOs defined with monitoring and alerting; load test meets target;
support channel live; runbooks written.

- [ ] **S3-01** Payments per ADR-005: hosted payment page, `orders`/`payments` tables with RLS, webhook Edge Function with signature check and idempotency — owner: backend-engineer · deps: none (sandbox adapter; real provider plugs in after H7) · accept: sandbox payment + refund recorded correctly
  - 2026-12-11: first adapter built, **off** (ADR-018): CoinGate crypto checkout, `payments`/`payment_events` (migration 056), `crypto-pay` webhook (token + API read-back, idempotent). Card provider and sandbox adapter still to do.
- [ ] **S3-02** Pricing page, checkout, receipts or invoices — owner: frontend-engineer + cfo · deps: S3-01 · accept: a customer can pay and gets a receipt
- [ ] **S3-03** Legal pages, cookie consent, account data export and deletion — owner: cco-dpo + frontend-engineer · deps: H9 for filing reference (draft without it) · accept: deletion removes the user's rows and files; export downloads their data
- [ ] **S3-04** Transactional email: custom SMTP for auth emails; booking and payment confirmations — owner: backend-engineer · deps: H11 (Supabase built-in email until then) · accept: emails arrive from the domain, pass SPF/DKIM
- [ ] **S3-05** Paid Supabase plan, backups verified, restore drill to a scratch project — owner: devops-sre · deps: H13 (Pro plan needed for backups) · accept: restore completed; time recorded in runbook
- [ ] **S3-06** Custom domain, TLS, security headers (CSP, HSTS) — owner: devops-sre · deps: H11 (Supabase built-in email until then) · accept: securityheaders-style check grade A or B
- [x] **S3-07** Load test: target 50 concurrent users; p95 < 2 s for data calls, < 15 s for AI calls — owner: devops-sre + qa-engineer · deps: S3-06 · accept: report in `docs/ops/load-test.md` — evidence: 2026-12-03 prod run 47012780009: pages p95 102 ms, data p95 199 ms, AI function 234 ms (model answer re-measured after MSJ-184 B1)
- [ ] **S3-08** SLOs (availability 99.5%, error rate < 1%), uptime monitoring, alerting, status page — owner: devops-sre · deps: S2-02 · accept: test alert reaches Marouane
- [ ] **S3-09** Runbooks: incident, rollback, key rotation, data breach notification — owner: devops-sre + cco-dpo · deps: S3-08 · accept: four runbooks in `docs/runbooks/`
- [ ] **S3-10** Support: WhatsApp Business or email support, FAQ — owner: customer-success · deps: H11 (Supabase built-in email until then) · accept: a test ticket is answered within the stated time
- [ ] **S3-11** Cost controls: per-user AI quota, Gemini budget alert, cost-per-active-user view — owner: cfo + backend-engineer · deps: S1-07 · accept: view shows cost/user; quota blocks abuse
- [ ] **S3-12** human: H17 live payment and refund (MSJ-138) — deferred to the TRL8 gate
- [ ] **S3-14** UX: toasts leave after 5 s; menus close on outside click or Escape; one menu open at a time (Jira MSJ-326) — owner: frontend-engineer · deps: none · accept: (1) a toast leaves the screen 5 s after it appears, read or not; the bell history keeps it; the X button removes it at once; (2) the Navbar "more" and user menus, the notification bell, the AI explanation bubble and the global search panel close on outside click and on Escape; clicks inside them do not close them; (3) opening a menu closes any other open menu, never two at once; (4) design unchanged (colours, radius, motion, dismiss button, aria); the bell gets `aria-label="Notifications"`; (5) tests: `test/NotificationToast.test.tsx` and `test/menuCoordinator.test.tsx` pass; tsc, vitest, build, `npm run audit:seo` and E2E journeys pass; CODEMAP rows updated. Out of scope: TravelAssistant chat panel and footer feedback dialog (modal panels, not menus)
- [ ] **S3-13** `/gate-check 3` and launch decision — owner: qa-engineer → security-engineer → ceo · accept: `docs/gates/TRL8.md` all PASS. **Customers allowed from here.**

## Sprint 4 — TRL8 → TRL9: launch and prove it in operation

**Gate (TRL9 evidence pack):** at least 30 consecutive days in production with paying
customers; availability ≥ 99.5% against the SLO; the CEO's customer target met (set in S4-01);
every P1 incident has a postmortem; defect inflow falling week on week; cost per active user
measured against revenue per user. The sprint starts the clock; the gate closes when the window ends.

- [ ] **S4-01** Launch plan and customer target (number of paying customers in 30 days) — owner: ceo + growth-marketer · deps: S3-13 · accept: target recorded in STATE.md
- [ ] **S4-02** Public launch: landing page, SEO basics, partner outreach (riads, agencies) — owner: growth-marketer · deps: S4-01 · accept: launch live; sources tracked
- [ ] **S4-03** Daily `/ops-check` — owner: devops-sre · deps: S3-08 · accept: a log entry for each day of the window
- [ ] **S4-04** Weekly feedback triage into the backlog — owner: customer-success → cpo · accept: a weekly summary, top issues ticketed
- [ ] **S4-05** Fix the top issues from real use — owner: engineers · accept: defect inflow trend falling
- [ ] **S4-06** Incidents and postmortems — owner: devops-sre · accept: every P1 has a postmortem within 48 h
- [ ] **S4-07** Weekly metrics: activation, conversion, retention, cost and revenue per user — owner: cfo + ceo · accept: four weekly reports
- [ ] **S4-08** `/gate-check 4`: compile the TRL9 evidence pack — owner: qa-engineer → ceo · accept: `docs/gates/TRL9.md` all PASS

---

## Youth section experiment (epic MSJ-336, flag `youth`, preprod only)
- [x] MSJ-337 Ifrane/Michlifen: no ski claim in data/morocco.json or seed · evidence: lint rule + seed:gen
- [x] MSJ-339 flag `youth` in config/features.ts (dev + preprod) · test/youth.test.tsx
- [x] MSJ-340 four season moods + config/seasons.ts · test/youth.test.tsx
- [x] MSJ-342 migration 034 four youth_* events (applied to preprod Supabase; production NOT applied: owner)
- [x] MSJ-345 lint-content: alcohol words and ski/snow promises fail the build
- [x] MSJ-343 story share card 1080×1920 (button on youth-mood trips, event youth_share) · test/storyCard.test.ts
- [~] MSJ-346 youth places: added Oukaïmeden ski area (Marrakech) and Anchor Point (Taghazout), sourced, no prices; Imsouane needs a new destination + verified photo · MSJ-347 fake-door readout
- Human/blocked: MSJ-338 name · 341 (after MSJ-233) · 344 (PR #49, MSJ-333) · 348 · 349 · 350

## Gamified explorer port (from gamified- repo)

- [x] GAME-1 Port game logic (`src/game`: destinations, explorerLogic, weatherLogic + tests) — PR #102, pending CI (tsc, tests, build)
- [~] GAME-2 Port the game UI to React inside the app: playable explorer at /game (`components/WorldExplorer.tsx`, offline, keyboard + on-screen buttons, EN/FR/ES/AR strings `game.*`); not yet ported: title/pause screens' art and the Genie world view (needs GAME-4) · test/worldExplorer.test.tsx
- [ ] GAME-3 Save player progress in Supabase with RLS, not localStorage
- [ ] GAME-4 Route any AI prompt (`buildGenieWorldPrompt`) through the `ai` Edge Function, never from the browser

## What happened to the earlier tasks

| Source | Task | Now |
| --- | --- | --- |
| migration_plan.md | GCS storage integration | Replaced: Supabase Storage `receipts` bucket (S1-01, done) |
| migration_plan.md | Firestore → Postgres data migration script | Dropped unless real customer data exists in Firestore; seed instead (S1-09) |
| migration_plan.md | Bridge frontend to Django REST | Cancelled: Django retired; supabase-js instead (S1-06) |
| migration_plan.md | Delete Firebase files and SDK | S1-10 |
| migration_plan.md | Final performance and security audit | S2-09, S3-13 |
| migration_plan.md | Express → Django API migration | Cancelled: both retired (ADR-001) |
| HANDOVER_GUIDE.md | ALLOWED_HOSTS, CORS, Google client, SSL | Replaced by Supabase Auth URLs (S1-04), Google OAuth (H14, MSJ-135), domain + TLS (S3-06) |
| Audit blocker 1-3 | One backend, one auth, one deploy target | Decided: ADR-001, ADR-003, ADR-002 |
| Audit blocker 4 | 23 vulnerable dependencies | S2-07 |
| Audit blocker 5 | No rate limiting | S1-07 (`ai_usage`) |
| Audit | Express routes unauthenticated; WebSocket open | Retired (S1-10); RLS (S1-01); Realtime (S1-08) |
| Audit | Firebase key unrestricted; Firestore rules inert | Moot after S1-10; rules re-implemented in Postgres (S1-01) |
| Audit | Netlify config has no backend | Moot: Lovable hosting + Supabase (ADR-002) |
| Audit | Hardcoded dashboard figures | S2-04 |
| Audit | Receipt parsing is a stub | S1-07 |
| Audit | Audit log erasable in the browser | Fixed in the database: append-only (S1-01), wired in S1-06 |
| Audit | Silent catch blocks; innerHTML banner | S2-03 |
| Audit | Model IDs disagree across layers | S1-07 (one config) |
| Audit | 1.8 MB bundle; Tailwind CDN; 65 `any` | S2-06 |
| Audit | Deprecated Python SDK, unpinned deps, nginx headers, duplicate Django settings | Moot: Django and nginx retired (S1-10); headers in S3-06 |
| Audit | No CI, monitoring, logging, health endpoint | S1-12, S2-02, S3-08 |
| Audit | `/api/auth/google/url` missing in Express | Moot: Supabase Auth |
| Audit | One-off image scripts in repo root | S1-10 |
| Open question | Real money in cards, TourPay, VAT? | H6 (MSJ-127); mock features hidden from customers until real (cpo) |
| Open question | Live deployment / exposed key | S1-13 rotate regardless |
| Open question | Pilot users and date | H5 (MSJ-126), S2-12 |
