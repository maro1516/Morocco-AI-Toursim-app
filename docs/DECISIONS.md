# Architecture decisions (ADRs)

Newest last. Add one whenever direction changes; never rewrite an accepted one, supersede it.

## ADR-001 Supabase is the only backend — accepted 2026-11-08
Replaces three disagreeing backends (Express in-memory, Django/Postgres, Firestore) plus
localStorage. Supabase gives Postgres with RLS, Auth, Storage, Realtime and Edge Functions.
Project `bdketbmewlhnjbdzlkhb`, region eu-west-1 (Ireland): the EU is the closest region and
the most likely to satisfy CNDP transfer rules (to confirm with counsel, L-03).
Consequence: `server.ts`, `backend/`, Firebase, Docker/nginx/App Engine/Netlify are deleted in S1-10.

## ADR-002 Lovable edits and hosts the frontend — accepted 2026-11-08
Code is imported into Lovable and synced to GitHub. Claude Code personas work on the GitHub
repo; Lovable's agent is used for mostly-visual changes. Lovable connects to the Supabase project above.

## ADR-003 Supabase Auth with roles in their own table — accepted 2026-11-08
Email and Google sign-in. Roles live in `user_roles` (users cannot edit them). Manager roles
(finance_manager, travel_manager) apply only within the manager's own company; `admin` is platform-wide.
Fixes a Firestore-rules gap where finance managers could read every company's expenses.

## ADR-004 All AI calls go through Edge Functions — accepted 2026-11-08
The Gemini key lives in Supabase secrets, never in the browser. Each function verifies the
user's JWT and records calls in `ai_usage` for rate limiting and cost tracking.

## ADR-005 Payments — open, decided in L-01/L-02
Stripe is excluded: it does not onboard Moroccan-registered companies. Candidates: CMI via a
Moroccan bank (weeks to certify) or a merchant-of-record service that accepts Moroccan sellers.
Depends on the revenue model (L-01). Card data never touches our servers (hosted payment pages).

## ADR-006 Separation of duties in the database — accepted 2026-11-08
Nobody approves their own expense; travellers cannot confirm their own bookings; cardholders
can only freeze or unfreeze; the audit log is append-only. Enforced by guard triggers and
verified by `supabase/tests/rls_isolation_test.sql` (29/29 passing on 2026-11-08).

## ADR-007 Autonomous by default; human work deferred and tracked in Jira — accepted 2026-11-08
Agents never wait on administrative work mid-sprint. Every human task lives in Jira epic MSJ-95,
scheduled at the latest gate that needs it, with a workaround until then (email sign-in before
Google sign-in, provider-agnostic payments with a sandbox adapter, Lovable subdomain before the
domain, free Supabase before Pro). Marouane is interrupted only for a blocking payment, with the
link, the amount, why and why work cannot continue. Trade-off accepted: deferring payment onboarding
adds its lead time (CMI: weeks) to the TRL8 date.

## ADR-008 Lovable dropped; Google Cloud Run hosts the app; Supabase until scale — accepted 2026-11-30
Supersedes ADR-002. Claude Code builds and previews directly (no Lovable editor or hosting).
- **Now → TRL8 beta:** Supabase free tier for Postgres, Auth, Storage, Realtime (no rework of the
  29/29 RLS model). App + API (Express, AI proxy) packaged with the existing Dockerfile for Cloud Run.
- **TRL9 / mass production:** move the backend to Google Cloud (Cloud Run + Cloud SQL Postgres) for
  FinOps control, decided on real cost data at that time (Cloud SQL has no free tier).
- **Portability rules until then:** plain Postgres SQL in migrations; app code talks to the data
  layer through `services/` (no supabase-js calls inside components); RLS policies read the JWT
  `sub` claim through one helper so the auth provider can be swapped; no Supabase-only extensions.
- Domain moroccoaitour.com stays registered at Lovable; its DNS records will point at Cloud Run.
- Tailwind is compiled at build time and fonts are self-hosted (the Tailwind Play CDN and Google
  Fonts links were removed from index.html).

## ADR-009 Firebase Hosting for the static app; one AI function with an offline guide — accepted 2026-12-01
Supersedes the Cloud Run part of ADR-008 for now (no billing account needed). The app is a static
Vite build on Firebase Hosting (free Spark plan), project `gen-lang-client-0843107815`, domain
moroccoaitour.com (registered at Spaceship, DNS A @ 199.36.158.100, CNAME www). Supabase stays the backend.
- All AI goes through one Edge Function `ai` (tasks: chat, itinerary, city-insights, city-places,
  city-details, search-cities, analyze-spending, parse-receipt). Guests may use chat and city tasks
  (20/hour per hashed IP); signed-in users 60/hour. Usage in `ai_usage`.
- When AI is unavailable (no key, offline, rate limit, error) the client answers from
  `services/guide.ts`, built on the Morocco dataset, and says so in the UI.
- Route ordering is deterministic (nearest neighbour + 2-opt in `routeUtils.optimizeRoute`), not AI.
- Artisans apply via `stall_applications`; admins approve with `review_stall_application()` (atomic).
- Bookings are requests (status pending); no payment is taken until a provider is chosen (ADR-005).

## ADR-010 Business model: Evaneos-style marketplace, FareHarbor-style sales, Nomad List way of working — accepted 2026-12-01
Owner's decision (Marouane, 2026-12-01).
- **Business model (Evaneos):** travellers plan for free with the AI planner, which brings the traffic. Revenue comes
  from local agencies, riads and bazaar sellers: listing, qualified leads, a white-label planner subscription,
  or a commission on confirmed trips.
- **Sales model (FareHarbor):** sell a simple tool to local providers first; bookings stay requests until a
  payment provider is chosen (ADR-005). No payment UI until then.
- **Way of working (Nomad List):** small, shipped often, measured; build only what the numbers ask for.
- **Moat:** Moroccan data (destinations, partners, real prices), local partners, Darija and French.
- **Validate before building more (human tasks):** talk to 10 agencies, sell a paid pilot to 3, check that SEO
  traffic converts (plan_from_destination, itinerary_generated, booking_requested), and keep or drop the
  commission after 60 days. Prices are never shown on the site until a partner has given them.

## ADR-011 Approval routing decided in Postgres; decisions only through RPCs (MSJ-218) — accepted 2026-12-02
Context: Perk (formerly TravelPerk) routes approvals by policy and amount. Until now a claim had one
step (finance approves), and nothing in the app could approve or reject it.
- **Routing (database trigger `expenses_route`, after the compliance check):** not compliant, or no manager
  assigned → finance only. Under the company's MAD limit → manager only. At or above it, or in any currency
  other than MAD (no FX rates in Postgres) → manager, then finance.
- **Default limit: 500 MAD** per company (`company_approval_rules`, editable by finance managers). Placeholder
  until the owner confirms the number.
- **Who may decide:** the named manager at the manager stage, any finance manager at the finance stage. Nobody
  decides their own claim, admins included. Enforced in `public.decide_expense` and `public.decide_expenses`.
- **Bulk:** decides only the claims the caller may decide and reports the rest as skipped (max 200 per call).
- **Routing fields are read-only to users:** `expenses_guard` refuses direct changes to the approval columns and
  `profiles_guard` refuses a manager change outside `set_approval_manager` (finance managers only, same company).
- **Audit and notice:** each decision writes `audit_logs` (`expense.approve` / `expense.reject`); the owner gets the
  existing notification when a claim is approved or rejected.
- **Not decided here:** an employee's manager is a single person; when they change, their waiting claims move to
  the new manager. Claims waiting for a manager who has left go to finance. Currency conversion for the limit is
  not done (non-MAD always goes to two steps). Translations of the new screen are left for later (the spend screen is English-only).


## ADR-012 Pre-production at pp.moroccoaitour.com (2026-12-03)
- Branch `preprod` deploys on every push (GitHub Actions `deploy-preprod.yml`) to a second Firebase Hosting site
  `moroccoaitour-pp` in the same project, mapped to `pp.moroccoaitour.com`. Production stays on `scripts/deploy.sh`.
- Preprod is `noindex` (header + robots.txt) so it never competes with moroccoaitour.com in search.
- Backend is the production Supabase project for now (Supabase branching needs a paid plan). Test with test accounts only.
- One-time setup (owner): create the site, add the custom domain + DNS records, add secret `FIREBASE_SERVICE_ACCOUNT`,
  add `https://pp.moroccoaitour.com/**` to Supabase Auth redirect URLs.

## ADR-013 Three environments, feature matrix and IAM in the database (MSJ-289/291) — accepted 2026-12-04
- **Context:** preprod shared the production database; "view as" and the business plan were reachable by any
  visitor (pick the demo admin profile), and the plan's text was in the public bundle.
- **Decision:** development / preprod / production, each with its own build mode (`VITE_APP_ENV`) and preprod
  with its own free Supabase project (`enxrdrnxymkzmdregfly`), migrated by CI. Screens are organised per
  environment in `config/features.ts`. Access to internal tools is an IAM permission map in Postgres
  (migration 030): admin-only permissions locked to admin roles, admin roles locked to an email allow-list
  (today only m.chaabani@enim.ac.ma). Internal documents live in `internal_documents` behind RLS (migration 031).
- **Consequences:** two free projects is the Free-plan limit; preprod pauses after a week idle (wakes on use).
  Production migrations stay a deliberate owner step. See docs/ENVIRONMENTS.md.


## ADR-014 Access policy as code on Supabase; PR #71 (Django) not resumed (MSJ-366) — accepted 2026-12-07
- **Context:** PR #71 codified access for the retired stack (Django `sync_access`, `server.ts`, Firestore) and was
  merged into the old `main` line, where the Django backend cannot start (no `urls.py`, no migrations). ADR-001
  makes Supabase the only backend; roles and IAM already live in Postgres (migrations 030, 033, 050).
- **Decision:** `iac/access/policy.json` is the single source for roles, IAM permissions, the role → permission
  map and the role-gated screens (read by `services/navigation.ts`). `scripts/access-policy.mjs` validates it
  against `public.app_role`, the migrations and the client, and generates `iac/access/generated/apply.sql`
  (idempotent rebuild) and `drift.sql` (read-only diff). No e-mail in the file: admins stay in
  `private.iam_admin_allowlist`. CI runs `npm run access:check` and the SQL test `access_policy_msj366_test.sql`.
- **Consequences:** the IAM screen can still change the role map in a database; `drift.sql` shows it and
  `apply.sql` puts the policy back. Running `apply.sql` in production is an owner step (MSJ-368 process).
  PR #71's code is not ported.

## ADR-015 Hosting moves from Firebase Hosting to Vercel, Git-linked to GitHub (MSJ-451) — accepted 2026-12-08
Supersedes the hosting half of ADR-009. Owner's decision (2026-12-08): GitHub keeps the code, PRs and reviews; Vercel builds
and deploys every push on its own builders, so deploys no longer depend on GitHub Actions minutes (billing block of 2026-12-07).
- One Vercel project `moroccoaitour` (team moroccoaitour). Production branch `master` -> moroccoaitour.com; every other
  branch (preprod included) is a Preview built with `build:preprod` against the preprod Supabase project.
- `vercel.json` is generated from `firebase.json` (`node scripts/vercel-config.mjs`) and checked by `test/vercelConfig.test.ts`,
  so both hosts serve identical rewrites, cache rules and security headers during the transition. Production hosts get the
  Firebase CSP unchanged; every other host also allows the preprod Supabase project and sends `X-Robots-Tag: noindex`.
- Env vars: none needed; the build reads the public `.env.production` / `.env.preprod` (publishable keys only, rule 5).
- Firebase stays live and untouched until the owner validates the DNS cut-over (docs/runbooks/vercel-cutover.md);
  then deploy-prod.yml / deploy-preprod.yml lose their Firebase deploy step. Supabase, Jira and Drive do not move.

## ADR-016 Automatic promotion to production; production migrations in the deploy (MSJ-368) — proposed 2026-12-11
- **Context:** features merged into `preprod` waited for a hand-opened PR into `master`, and production migrations
  were applied by hand, which left the production history out of step (MSJ-368).
- **Decision:** `Promote to production` (`.github/workflows/promote-prod.yml`, `scripts/promote-prod.mjs`) opens one
  promotion PR per feature not yet on `master`, with auto-merge on. `Deploy production` applies pending Supabase
  migrations (`supabase db push`) in its approved job, after `check-migrations.mjs --allow-new`, before the site deploy.
- **Kept:** one PR per feature (never `preprod` → `master`), the owner's review on `master` and approval of the
  `production` environment. Tested in `test/promoteProd.test.ts`.
- **Needs (owner):** `PROMOTION_TOKEN`, Allow auto-merge, production history repair, `SUPABASE_DB_PASSWORD_PROD`.

## ADR-017 Google Analytics 4 next to first-party analytics, behind the existing consent (MSJ-477) — accepted 2026-12-11
- **Context:** the owner asked for Google Analytics. First-party analytics (`analytics_events`, MSJ-163) and the consent
  banner already exist; visitors include EU travellers, so Google tags must respect consent (Consent Mode v2).
- **Decision:** `services/googleAnalytics.ts`, driven by `services/telemetry.ts`. The measurement id comes from
  `VITE_GA_MEASUREMENT_ID` (public, not a secret; unset = GA off). Nothing from Google loads before "Accept analytics";
  then consent defaults to denied for all four signals and only `analytics_storage` is granted (ads signals, Google
  signals and ad personalisation stay off). Page views are sent on route changes (`send_page_view: false`, no query
  string). Product events are forwarded; key events are `trip_planned`, `booking_request_sent` and `login` (with
  `method`). Withdrawing consent denies again, sets `ga-disable-<id>` and deletes `_ga` cookies. CSP allows the
  googletagmanager.com / google-analytics.com hosts. Privacy policy (`data/legal.json`) lists Google Analytics.
- **Consequences:** the GA property, data retention (14 months), key-event marking and the id are owner steps.
  Set the id for production only so preprod tests stay out of the real statistics.

## ADR-018 Crypto payments: CoinGate hosted checkout, built and switched off (MSJ-108 adapter) — proposed 2026-12-11
- **Context:** the owner asked for crypto as a payment method. Legal check (2026-12-11): for a Moroccan business, operations
  in virtual currencies are still an exchange-control offence (Office des Changes, Nov. 2017). Draft law 42-25 on
  crypto-assets (Nov. 2025) is not adopted (target 2027) and treats crypto as financial assets, not a means of payment.
- **Decision:** build the adapter now, off everywhere, so it is ready when the law or a foreign entity allows it.
  Provider: **CoinGate** (MiCA crypto-asset service provider licensed by the Bank of Lithuania, Morocco on its supported
  list, 1% fee, settlement in EUR/USD/GBP or stablecoin). Coinbase Commerce closed on 2026-03-31 (Coinbase Business: US
  and Singapore entities only); BitPay settles to bank accounts in a few currencies, not MAD; NOWPayments has no MiCA licence.
- **How:** migration 056 (`payments`, `payment_events`, `record_payment_event`, `payments_by_tokens`), Edge Function
  `crypto-pay` (admin creates the hosted page; webhook checks a per-payment token and reads the order back from the API,
  because CoinGate callbacks are not signed). Double switch: server env `CRYPTO_PAYMENTS_ENABLED=true` and
  `config/features.ts` `crypto_payments` (envs `[]`). ADR-005 still holds for card payments.
- **Needs (owner):** legal advice first; then a CoinGate business account (KYB) and its API token in Supabase secrets.
  Steps: docs/runbooks/crypto-payments.md.
- **2026-12-20 (owner ask: crypto as a payment option):** the traveller picks crypto in My Bookings. The host sets an
  online price on an accepted request (migration 20261220000100, `host_quote_booking`); the browser sends only the
  request token and `crypto-pay` (action `checkout`) opens or reuses one CoinGate order for that price. One open
  payment per request (unique index). Still off everywhere until the legal advice and the CoinGate account.

## ADR-019 One address per role space, then one subdomain per role — accepted 2026-12-12 (step 1)
- **Context:** the owner wants each role to have its own short entry, e.g. admin.moroccoaitour.com. Until now only public
  pages had a URL; the admin console, partner space, chauffeur console and business-travel screens all lived at "/", and
  Arabic had no address.
- **Decision:** step 1 (this change): paths per space, no language prefix, served the noindex app shell:
  `/admin` (+ `/admin/leads|audit|plan|profiles|eco|carbon`), `/partner` (+ `/partner/manage` for the partner roles'
  console), `/driver` (chauffeur console), `/business` (+ `/business/<tool>`, `/business/manage`). The console's address
  follows the account's real role (`spacePathFor`). `/ar/` joins `/fr/` and `/es/`; its canonical stays English until the
  Arabic home is pre-rendered (then add hreflang `ar`). `/partner/review` keeps its overlay over the home.
- **Step 2 (owner's go, after the Vercel cut-over of ADR-015):** admin., partner., driver., business.moroccoaitour.com
  (and *.pp.) mapped by host onto these paths; Supabase session and consent moved to a cookie on .moroccoaitour.com
  (today the session is per origin, in localStorage); DNS records at Spaceship; Supabase Auth and Google redirect URLs.
- **Step 2 (accepted 2026-12-12, owner's go):** admin., partner., driver., business.moroccoaitour.com and the same under
  pp.moroccoaitour.com. Vercel serves the app shell on these hosts (host rewrite in scripts/vercel-config.mjs; they are
  not production hosts, so they get noindex). The app maps the host onto the step-1 paths (services/spaceHost.ts:
  admin.…/leads = /admin/leads); a screen of another space or a public page opens on its own host. The apex keeps the
  step-1 paths. The Supabase session and the privacy choice move from localStorage to cookies on .moroccoaitour.com
  (.pp.moroccoaitour.com in preprod), split into ~3 KB parts, SameSite=Lax, Secure; an older localStorage copy is moved
  once then deleted so a sign-out on one host holds everywhere. These cookies are readable by page scripts, exactly like
  the localStorage they replace. The subdomains do not need the apex cut-over: each one is a new CNAME to Vercel.
  Outside the code (owner): DNS records at Spaceship, Supabase Auth redirect URLs for the new hosts (prod and preprod
  projects). Runbook: docs/runbooks/role-subdomains.md.
  Hosting (owner's choice 2026-12-12, "Rester sur Firebase"): the subdomains are custom domains on Firebase Hosting, not
  Vercel (Vercel Hobby forbids commercial use; Pro is over budget). Firebase cannot rewrite by host, so each space screen
  address (/leads, /spend, /manage…) rewrites to the noindex app shell; the Vercel host rule stays, unused.
- **Step 3 (owner's ask 2026-12-13, driver, partner and business first; admin later):** each role space shows only its
  own screens. The management console keeps, per address (/driver, /partner/manage, /business/manage or their
  subdomains), only that space's tabs (services/navigation.ts SPACE_CONSOLE_TABS): driver = the chauffeur's own console
  (an admin sees the driver list there); partner and business = overview, bookings, images. Users, companies,
  applications, insights, IAM, leads and agents stay in the admin space. On driver., partner. and business. the top bar
  has no traveller links and the menu keeps the space's screens and the profile (SPACE_MENU); an account that opens
  another role's space gets a link to its own. The main site and admin. are unchanged for now. This narrows what is
  drawn; access is still enforced by canOpen and RLS.
  business. as a separate product (owner's ask 2026-12-14, "totally separated from users experience"): its top bar
  holds Expenses, Company events, Team and Travel policy, with a Business badge; the menu holds VAT, cards, wallet,
  flight status, the console and the profile; the logo and sign-out lead to the business home. No destination search,
  requests list, trip draft, booking drawers, travel assistant, install banner, Sahara shortcut or traveller dashboard;
  a short footer with the legal pages (components/business/BusinessFooter.tsx). Switch: travellerFeaturesOn(space).
  - **No traveller page on business. (owner's ask 2026-12-19):** the pre-rendered home is the traveller page and Firebase Hosting serves the same files on every host, so `public/space-boot.js` (a plain same-origin script, the CSP forbids inline ones) runs in `<head>` before paint: on business. it adds `html.business-host`, which hides `#root` until the app has mounted, sets the business title, and the boot loader then loads the app at once. App keeps that title on every business. screen.
  - **partner. as its own product too (owner's ask 2026-12-19):** same treatment as business.: `ownProduct(space)` in services/navigation.ts names the own-product spaces (badge, home screen, tab title). partner.'s top bar holds the partner's two jobs, "My file & terms" (lifecycle, checks, offers published, commission and terms: tab `partner`) and "Bookings & photos" (the console at /partner/manage, titled for the partner); the menu keeps the profile. No traveller features, the short footer, and space-boot.js hides the traveller page there as on business.
