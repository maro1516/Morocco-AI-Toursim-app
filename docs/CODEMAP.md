# CODEMAP — where everything is

One row per source file. Use this instead of exploring the repo. Update a row when you change a file.

| File | Purpose | Lines |
| --- | --- | --- |
| `App.tsx` | Root: routing between sections, global state, layout; tab title/description from TAB_META (EN) or `localTabMeta` (FR/ES/AR, MSJ-482); home: hero, then SampleItineraryPreview (MSJ-440), then QuickStart; business. and partner. hide the traveller widgets and use BusinessFooter (travellerFeaturesOn, ownProduct), and keep their space title ("Business travel" / "Partner space" | Morocco AI Tour) on every screen | 731 |
| `App.tsx` | Root: routing between sections, global state, layout; tab title/description from TAB_META (EN) or `localTabMeta` (FR/ES/AR, MSJ-482); home: hero, then SampleItineraryPreview (MSJ-440), then QuickStart; business. hides the traveller widgets and uses BusinessFooter (travellerFeaturesOn), and keeps the title "Business travel | Morocco AI Tour" on every screen | 731 |
| `components/AITooltip.tsx` | AITooltip UI; uses useMenu (MSJ-326) | 94 |
| `components/AdminDashboard.tsx` | Admin console: real stats, users/roles, bookings, seller applications, CSV export; Chauffeurs tab (admin) and chauffeur console tab (role `chauffeur`); MSJ-332 tabs Leads (`leads.read_all`) and Support agents (feature `admin.agents`, `support.manage`); ADR-019 step 3: tabs narrowed to the space of the address (consoleTabsFor), link to the account's own space when none fit; on partner. titled "Bookings & photos" with an "Offer photos" tab | 568 |
| `components/AuditManagement.tsx` | Audit log viewer (audit_logs only); invented audits/rates/playbooks and fake "Clear Logs" removed (MSJ-386) | 73 |
| `components/AuthModal.tsx` | Email/password + Google sign-in via Supabase Auth | 190 |
| `components/BookingModal.tsx` | Bazaar booking request (4 steps, 18+): brand tokens, request wording, "Price" via pricing.ts (no "$" total), total and policy price check only on a confirmed price (MSJ-297), no promised reply time, EN/FR/AR (MSJ-328) | 225 |
| `components/BrowseStalls.tsx` | Bazaar: stalls from the database only (loading/empty/no-match states, no sample fallback, no invented quote or address); "Request" opens the booking request; EN/FR/AR (MSJ-205) | 215 |
| `components/CarbonTracker.tsx` | CarbonTracker UI | 260 |
| `components/CityCard.tsx` | City card with AI insights; highlight badges space-separated for text extraction (MSJ-438) | 224 |
| `components/CorporateEventHub.tsx` | CorporateEventHub UI; dead "Manage Event" removed (MSJ-385) | 161 |
| `components/Dashboard.tsx` | Traveller dashboard on real Supabase data; favourite cities link to /destinations/<slug> (MSJ-386) | 578 |
| `components/Destinations.tsx` | Destination explorer: search, places, Plan a trip / Ask the advisor CTAs, lazy destination map; lazy `ExploreMap` above the grid (MSJ-249); MSJ-307: one city list (cards) driven by `CityFilterBar` + the map's answer, 12 cards then "Show all", sticky `TripBar`; MSJ-482: title/description via `localDestinationsMeta` outside English; MSJ-203: ShareButton on the city page, og:image = city photo | 738 |
| `components/GuidePage.tsx` | One travel guide (same text as /guides/<slug>) + guides index; MSJ-415 load-into-planner; MSJ-203: ShareButton and an article social card with the guide photo | 109 |
| `components/ProfilePage.tsx` | Traveller profile and settings form, explorer rank/quests/share, account data; MSJ-203: OfficialAccounts row (empty until handles are given) | 172 |
| `components/molecules/CityFilterBar.tsx` | MSJ-307: type chips + region picker with faceted counts, clear; controlled (`services/cityFilters.ts`), reused by MSJ-209 | 70 |
| `components/molecules/TripBar.tsx` | MSJ-307: sticky "Your trip: n cities · See route" bar, hidden when the trip is empty; fires `mat:tripbar` so the assistant button folds (MSJ-309) | 38 |
| `components/atoms/Logo.tsx` | MSJ-310: the one logo lockup (header `<Logo />`, footer `<Logo size="sm" />`) | 20 |
| `components/molecules/ScrollStrip.tsx` | MSJ-309: horizontal strip with edge fade + next/previous arrows (one screen per tap), RTL, nothing extra when it fits; used by the Explore sub-nav and RoadmapVisual | 75 |
| `services/cityFilters.ts` | MSJ-307: `typeOf` (category → imperial/historic/desert/coast/mountain), `applyPlaceFilters`, `placeFilterCounts`, `FIRST_PAGE` | 55 |
| `components/EcoTour.tsx` | EcoTour UI; dead "Calculate Emissions" removed (MSJ-385) | 167 |
| `components/FlightStatus.tsx` | FlightStatus UI | 264 |
| `components/Footer.tsx` | Footer links, legal row, About and Host-a-stall modals (honest copy, i18n EN/FR/AR, MSJ-205), feedback dialog; MSJ-203: OfficialAccounts row (renders nothing until data/social.json lists the handles) | 330 |
| `components/GlobalSearch.tsx` | AI-assisted global search; uses useMenu (MSJ-326) | 125 |
| `components/HeroCarousel.tsx` | HeroCarousel UI | 96 |
| `components/ImageEditor.tsx` | ImageEditor UI | 345 |
| `components/ItineraryGenerator.tsx` | Itinerary builder: QuickStart on top (moods, ready trips, Surprise, Build now), ?trip/?mood/?go auto-build, form folded under "Customise every detail" (opened by ?edit=1, MSJ-440), animated route, save; strings in EN/FR/AR; route estimate is read-only and labelled (straight-line, 80 km/h); business-trip hours set stops per day (MSJ-205); AI hotel price never shown, "Price on request" (MSJ-297); who's travelling (solo/couple/family/friends) and reason (holiday, visiting family, spiritual) feed the plan; saved profile interests prefill; MSJ-384: each day's city links to its city page with its stays/restaurants (`StagePlaces`); saved profile who/why (`travelParty`/`tripReason`, MSJ-488) prefill with style and budget unless the visitor already picked them here; choices from types.ts TRAVEL_PARTIES/TRIP_REASONS | 1069 |
| `components/MultiCurrencyWallet.tsx` | Currency wallet UI (mock) | 307 |
| `components/Navbar.tsx` | Header: main links first then "More" (MSJ-309), language, search, notifications, "Requests" button with visible label and count (MSJ-308), account menu; more and user menus use useMenu (MSJ-326); ADR-019 step 3: on driver./partner./business. no traveller links, menu narrowed to the space; business.: business top bar and badge, no search, requests, trip draft or traveller dashboard | 410 |
| `components/NewExpenseModal.tsx` | New expense: receipt attach (AI read only when AI on, MSJ-224), receipt date, cost centre (MSJ-222), duplicate warning (MSJ-223) | 222 |
| `components/NotificationProvider.tsx` | Notification context + WebSocket client; toasts leave after 5 s via their own timers (MSJ-326, test/NotificationToast.test.tsx); bell menu uses useMenu | 270 |
| `hooks/useMenu.ts` | MSJ-326: shared open-menu coordinator (one open menu at a time), outside-click and Escape close (tested by test/menuCoordinator.test.tsx) | 83 |
| `test/NotificationToast.test.tsx` | MSJ-326: toast 5 s lifetime, per-toast timers, bell history, bell closes on outside click | 120 |
| `test/menuCoordinator.test.tsx` | MSJ-326: one open menu at a time, outside click, Escape, unmount | 90 |
| `components/PolicyBuilder.tsx` | Travel policy editor with AI suggestions | 298 |
| `components/ReservationBasket.tsx` | MSJ-308: "Requests" panel (not a cart): request wording, "Price on request", empty state with Browse, sign-in to send, 18+ confirmation, sends each line via `dataService.saveBooking` (amount 0 unless verified), confirmation with next steps | 210 |
| `components/SmartImage.tsx` | SmartImage UI | 96 |
| `components/SpendManagement.tsx` | Spend overview; mounts the approvals inbox above the tabs; "Company tools" tab lazy-loads BusinessHub (MSJ-217) | 546 |
| `components/ApprovalInbox.tsx` | MSJ-218 approvals inbox: queue, bulk approve/reject, swipe, finance rules and approvers (`swipeOutcome`) | 358 |
| `components/TeamOnboarding.tsx` | TeamOnboarding UI | 259 |
| `components/TourBuilder.tsx` | Custom tour builder | 255 |
| `components/TravelAssistant.tsx` | Floating Morocco assistant (AI chat with history, sources, guide fallback); button label states the mode ("Travel guide (offline answers)" while AI is off), folds to the icon on scroll, after 6 s or when the trip bar shows (MSJ-309); "Help & support" tab opens the lazy ContactForm (feature `contact_form`, MSJ-332) | 290 |
| `components/VatRecovery.tsx` | VAT report (MSJ-34): real expenses via view `vat_lines`, period filter, deductible/excluded/to-complete totals, CSV; "not switched on" state until migration 024 | 150 |
| `components/VirtualCards.tsx` | Virtual card list (mock) | 181 |
| `components/atoms/Badge.tsx` | Badge UI | 21 |
| `components/atoms/ConfirmModal.tsx` | ConfirmModal UI | 80 |
| `components/atoms/Notification.tsx` | NotificationType UI | 46 |
| `components/atoms/RichText.tsx` | Safe renderer for Markdown subset (bold, bullets, `/destinations/` links only, MSJ-285) | 37 |
| `components/map/MapKit.tsx` | Shared Leaflet setup: icons, tiles (source from services/mapTiles.ts), FitToPoints (first fit without animation, MSJ-505), Morocco view | 104 |
| `services/mapTiles.ts` | Basemap choice: CARTO Voyager with VITE_CARTO_BASEMAP_KEY, else OpenStreetMap (MSJ-505) | 0 |
| `components/molecules/ExpenseRow.tsx` | ExpenseRow UI | 60 |
| `components/molecules/ExperienceGrid.tsx` | ExperienceCard UI; clickable (role=button, Enter/Space) only when given onClick, arrow shown only then (MSJ-377) | 205 |
| `components/molecules/ExperienceDetail.tsx` | MSJ-377: detail sheet for riad/trek/event/food cards: description, highlights, trek itinerary, add city to trip, open city guide; no price/rating; tests `test/experienceDetail.test.tsx` | 125 |
| `components/molecules/VirtualCard.tsx` | Card tile with masked number | 52 |
| `components/organisms/CulturalEvents.tsx` | CulturalEvents UI; reads `events()` from data/morocco.ts (MSJ-378) | 42 |
| `components/organisms/FoodExperiences.tsx` | FoodExperiences UI; reads `foodExperiences()` from data/morocco.ts (MSJ-378) | 43 |
| `components/organisms/RiadCollection.tsx` | RiadCollection UI; reads `riads()` from data/morocco.ts (MSJ-378); card opens ExperienceDetail (MSJ-377, same in SaharaTreks, CulturalEvents, FoodExperiences) | 53 |
| `components/organisms/RoadmapVisual.tsx` | Roadmap: map + calendar of planned stops and reservation requests; EN/FR/AR (MSJ-205); popup "Explore" opens the city guide via onOpenCity (MSJ-385) | 384 |
| `components/organisms/SaharaTreks.tsx` | SaharaTreks UI; reads `treks()` (start town = city it is stored on) from data/morocco.ts (MSJ-378) | 44 |
| `constants.tsx` | Static content: hero images, stalls, categories, analytics sample. Riads/treks/events/food moved to data/morocco.json (MSJ-378) | 57 |
| `data/morocco.json` | 40 Morocco destinations / 52 places + 11 `experiences` on their city (3 riads, 2 treks, 3 events, 3 food; MSJ-378) (single source of truth) | 1927 |
| `data/morocco.ts` | Typed export of the dataset + the 12 regions; `riads()` `treks()` `events()` `foodExperiences()` read city `experiences` from the bundle (MSJ-378) | 38 |
| `data/stalls.json` | Seed marketplace stalls | 50 |
| `firebase.json` | Firebase Hosting config (SPA rewrites: /fr/**, /es/**, /profile and the fallback of /sahara, /planner, /map, /experiences go to the neutral dist/app-shell.html (MSJ-484; was the English home), /my-bookings and /partner/review keep /index.html (overlays over the home), cache and security headers; SEO-07: 301 /trip-planner → /planner and /tour-builder → /planner?mode=builder, X-Robots-Tag noindex on /profile, /my-bookings, /partner/review; ADR-019: /ar/**, /admin(/**), /driver, /business(/**), /partner, /partner/manage → app-shell.html; ADR-019 step 2: the role subdomains' screen addresses /leads, /audit, /plan, /profiles, /eco, /carbon, /manage, /spend, /events, /vat, /cards, /team, /policy, /wallet, /flight → app-shell.html) | 16 |
| `vercel.json` | Vercel hosting config, GENERATED from firebase.json by scripts/vercel-config.mjs (same rewrites (MSJ-484: app-shell.html fallback), redirects, cache, security headers; non-prod hosts: preprod Supabase in CSP + noindex; no trailingSlash rule, SEO-13) (MSJ-451) | 60 |
| `hooks/useAuth.ts` | Current user + view role; demo roles ("view as") only with IAM `view_as.use` (MSJ-291) | 45 |
| `services/leads.ts` | MSJ-332: client for migration 033: `submitLead` (submit_lead, args in `submitArgs`), `listLeads`/`leadContacts` (RLS reads), `slaBreaches` (lead_sla_breaches), `assignLead`, `logLeadContact`, `moveLead`, `nextMoves`, templates from data/contact-templates.json (`templatesFor`, `fillTemplate`), support_agents `listAgents`/`addAgent` (upsert)/`removeAgent` (admin RLS), `leadError` → rateLimited/contactNeeded/invalid/forbidden/unavailable | 190 |
| `services/i18nSupport.ts` | MSJ-332: EN/FR/AR/ES strings for the contact form, leads inbox and agents tab (`useSupportI18n`, `st`); completeness in test/leadsInbox.test.tsx | 470 |
| `components/ContactForm.tsx` | MSJ-332: public contact form (sender traveller/business/data request, message, name, email or phone) → submit_lead; rate-limit, invalid and unavailable messages; used on /faq and in the help chat | 125 |
| `components/LeadsInbox.tsx` | MSJ-332: leads inbox (screen `leads` for support agents and admins, Account menu "Leads inbox"; also the admin console Leads tab): filters by team/state, SLA due time, overdue badge from lead_sla_breaches(), detail + contact log, claim/assign (assign_lead), log a contact with a template (log_lead_contact), Qualified/Booked/Lost (move_lead) | 390 |
| `components/AdminSupportAgents.tsx` | MSJ-332: Admin → Support agents: add (upsert) or remove commercial/guide agents in `support_agents` (admin-only RLS from migration 033) | 135 |
| `test/contactForm.test.tsx` · `test/leadsInbox.test.tsx` | MSJ-332: submit_lead args, rate-limit message, axe; inbox empty state, overdue badge, assign/log/move RPC calls, refusals shown, agents add/remove, nav gate, i18n completeness | 330 |
| `e2e/contact-form.spec.ts` | MSJ-332: Playwright journey (/faq and chat tab, submit_lead stubbed); skips on builds without feature `contact_form` | 60 |
| `hooks/useReservations.ts` | Unsent requests, kept in localStorage `mat_requests_v1` (MSJ-308) | 40 |
| `hooks/useRoadmap.test.ts` | add/remove/dedupe; two components share one trip (MSJ-307) | 55 |
| `hooks/useRoadmap.ts` | Trip cities: one shared store (useSyncExternalStore) for every component, kept in localStorage, follows other tabs (MSJ-307 fix: card adds now reach the map route) | 55 |
| `hooks/useStalls.ts` | Live marketplace stalls with bundled fallback | 11 |
| `imageRegistry.ts` | Image URL registry used by SmartImage | 35 |
| `index.tsx` | Entry: mounts App after the first frame and once the visitor's language chunk is in (`i18nReady`, MSJ-232), registers service worker | 58 |
| `postcss.config.js` | postcss | 3 |
| `public/service-worker.js` | Offline shell + bounded map-tile cache; never caches data/AI | 72 |
| `public/space-boot.js` | MSJ-501: in `<head>` before paint, on business. and partner. (and their pp. hosts) adds `html.space-host` + `html.<space>-host` (index.css hides the pre-rendered traveller page until the app mounts) and the space title | 10 |
| `public/space-boot.js` | MSJ-501: in `<head>` before paint, on business. (and business.pp.) adds `html.business-host` (index.css hides the pre-rendered traveller page until the app mounts) and the business title | 9 |
| `scripts/gen-morocco-seed.mjs` | Generates supabase/seed/morocco_seed.sql from data/*.json; city `experiences` not seeded (no table fits, MSJ-378) | 39 |
| `services/aiClient.ts` | Transport to the `ai` Edge Function, typed AiError codes; no request at all while the AI switch is off (MSJ-288 finding) | 69 |
| `services/aiService.ts` | Every AI feature, with automatic fallback to the offline guide; `mapQuery` (MSJ-255) keeps only dataset names | 136 |
| `services/analytics.ts` | Booking series, mix, revenue and CSV export for dashboards | 37 |
| `services/budgetUtils.ts` | Budget maths and currency conversion | 68 |
| `services/cityService.ts` | Morocco destinations: bundled data, live Supabase copy, useCities(), findCity() | 77 |
| `services/dataService.ts` | All database access (stalls, bookings, expenses, approvals queue and decisions, cards, itineraries, audit, users, places, applications) | 403 |
| `services/guide.ts` | Offline Morocco guide: chat answers, itineraries (profile-aware: budget, party, purpose, season; flags long legs, dropped stops, no repeated day trips), search, spend summary; plan text in the UI language via services/plannerText.ts (MSJ-487); one lesser-known nearby town every second leisure day (MSJ-490) | 351 |
| `services/plannerText.ts` | MSJ-486/487: the trip planner's words in EN/FR/ES/AR (ItineraryGenerator card, budget and exchange-rate labels, offline guide sentences, slow days, advice); `pt()`; no React, used by services/guide.ts; tests `test/plannerText.test.ts` | 367 |
| `services/imageService.ts` | Image generation/editing + cache | 89 |
| `services/itineraryUtils.ts` | Itinerary filtering and plain-text export | 29 |
| `services/routeUtils.ts` | Distances, route insights, deterministic route optimiser | 109 |
| `services/securityService.ts` | Card number masking | 4 |
| `services/session.ts` | Auth session store (sign in/up/out, Google, profile + roles + IAM permissions + active support team, MSJ-332); counts redirect sign-ins (Google, magic link) once the session arrives; role priority includes `chauffeur`; profile maps and saves travel_party/trip_reason as travelParty/tripReason (MSJ-488) | 233 |
| `services/googleAnalytics.ts` | GA4 behind consent: Consent Mode v2, gtag loaded only after Accept, event mapping (trip_planned, booking_request_sent, login), cookie cleanup on withdrawal; off without `VITE_GA_MEASUREMENT_ID` (ADR-017) | 105 |
| `services/supabaseClient.ts` | Single Supabase client + unwrap() error helper; ADR-019 step 2: on moroccoaitour.com the session is kept in shared cookies (sharedStorage) | 20 |
| `services/spaceHost.ts` | ADR-019 step 2: role subdomains (admin./partner./driver./business., and under pp.) ⇄ space paths: hostSpace, siteOf, toAppPath, toBrowserUrl | 50 |
| `services/sharedStorage.ts` | ADR-019 step 2: session and privacy choice in cookies on .moroccoaitour.com / .pp.moroccoaitour.com (split into parts, old localStorage copy moved once) | 85 |
| `services/travelPolicyService.ts` | Booking compliance check | 29 |
| `supabase/functions/ai/gemini.ts` | Minimal Gemini REST client; server-side timeout (GEMINI_TIMEOUT_MS, default 22 s) | 82 |
| `supabase/functions/ai/index.ts` | AI Edge Function: auth, rate limit (rules in ratelimit.ts, fail closed), usage log, task router | 79 |
| `supabase/functions/ai/ratelimit.ts` | MSJ-266: client IP from the platform-added X-Forwarded-For hop, per-user/guest/all-guests hourly limits, fail-closed decide() (tested by test/aiRateLimit.test.ts) | 34 |
| `supabase/functions/ai/itinerary.ts` | Traveller brief for the itinerary prompt and normalizeItinerary (exact day count, coordinates inside Morocco, no prices); tested by test/tripPlannerProfiles.test.ts | 104 |
| `supabase/functions/ai/tasks.ts` | AI task prompts and validation; `map_query` (MSJ-255) keeps only names the client sent; itinerary prompt carries the traveller profile and its answer goes through itinerary.ts | 218 |
| `supabase/functions/ai/tasks_test.ts` | Deno tests for tasks, incl. map_query validation; run in CI by `.github/workflows/edge-tests.yml` (MSJ-489) | 90 |
| `supabase/migrations/20261202000023_approval_routing.sql` | MSJ-218: manager per employee, company MAD limit, claim routing trigger, approval_queue view, decide/bulk/assign RPCs | 263 |
| `supabase/tests/approvals_msj218_test.sql` | MSJ-218 SQL checks (34), rolled back; run in psql or the SQL editor | 198 |
| `test/approvalInbox.test.tsx` | MSJ-218 component, swipe and axe tests | 151 |
| `tailwind.config.js` | tailwind | 26 |
| `types.ts` | Shared TypeScript types for all entities (Expense carries approval stage fields; `CityExperience` = how morocco.json stores riads/treks/events/food, MSJ-378); `UserRole` includes `chauffeur`; `TRAVEL_PARTIES`/`TRIP_REASONS` = the planner's who/why values, also on TravellerProfile, MSJ-488) | 274 |
| `vite.config.ts` | Vite build config | 30 |
| `vitest.config.ts` | Test runner config | 12 |
| `src/game/destinations.ts` | Moroccan realms, regions, discovery actions and Darija phrases (static game content) | 912 |
| `src/game/explorerLogic.ts` | Explorer game rules: screen states, passport, expedition snapshot, landmark approach | 501 |
| `src/game/explorerLogic.test.ts` | Unit tests for explorerLogic | 210 |
| `src/game/weatherLogic.ts` | Time-of-day presets, climate zones, forecast points and best-moment assessment | 455 |
| `components/WorldExplorer.tsx` | GAME-2: playable Morocco explorer at /game: walk (arrows/WASD or buttons), landmark discoveries (Space/E/Q), passport stamps and XP via `src/game/explorerLogic`; progress in memory only (GAME-3 saves it); no AI call | 274 |
| `test/worldExplorer.test.tsx` | /game route and explorer: start, steps, pause, discovery unlocks a stamp | 50 |

Tests: `test/` (Vitest, offline Supabase mock in test/supabaseMock.ts), `supabase/functions/ai/tasks_test.ts` (Deno), `supabase/tests/rls_isolation_test.sql`.
| components/SavedTripModal.tsx | Saved trip view: days (stage city closes the modal then opens the city page, MSJ-384), share, offline (tripPack), delete (dataService.deleteItinerary) | done |
| components/molecules/ItineraryDays.tsx | Day-by-day list of an itinerary; MSJ-384: a stage whose city is ours links to /destinations/<slug> (optional `onOpenCity`, `cities`) and shows `StagePlaces` | done |
| `components/molecules/StagePlaces.tsx` | MSJ-384: `cityForStage`, `stagePlaces` (≤3 Hotel/Camp stays, ≤3 restaurants from the city's `places`), `openCityPage`, `StageCity` link, `StagePlaces` "Where to stay"/"Where to eat" rows with Save to trip (tripDraft) + request (bookingRequest drawer); no price unless pricing.ts allows; nothing for an empty kind; tests `test/itineraryStages.test.tsx` | 111 |
| components/FaqPage.tsx | /faq page from data/faq.json, current language | done |
| components/OnboardingTips.tsx | First-visit 3-step tips, after consent, remembered locally; on phones waits for a scroll/tap so the mood chips stay visible (MSJ-329) | done |
| components/atoms/LanguageSwitcher.tsx | EN/FR/ع switch (services/i18n) | done |
| components/atoms/AiQuotaLine.tsx | AI questions left this hour (ai_usage, RLS own rows) | done |
| data/faq.json | Help topics EN/FR/AR: support chat + /faq + prerender | done |
| data/contact-templates.json | MSJ-323 reply templates per team and lead state, EN/FR (keys = `lead_contacts.template_key`); test `test/contactTemplates.test.ts` | done |
| scripts/e2e.mjs | Playwright core journeys + axe scan (`npm run e2e`, E2E_BASE) | done |
| `components/NotFound.tsx` | Real 404 screen (MSJ-165) | 37 |
| `components/CreditsPage.tsx` | /credits: photo authors and licences (MSJ-158) | 33 |
| `components/atoms/PhotoCredit.tsx` | Caption under a photo (never an overlay) | 29 |
| `components/atoms/LegalIdentity.tsx` | Legal identity block from config/legal.ts (empty until MSJ-129) | 6 |
| `components/atoms/OfficialAccounts.tsx` | MSJ-203: "Follow us" links to the official accounts; null while the list is empty; used in Footer and ProfilePage | 22 |
| `components/molecules/ShareButton.tsx` | MSJ-203: `shareLink` (Web Share API → clipboard → failed) + ShareButton (44px, labelled "Share: <title>", always-mounted status, manual-copy box on failure); shares only public paths via shareUrl; tests `test/shareButton.test.tsx` | 82 |
| `scripts/social-card.mjs` | MSJ-203: social card rules (SOCIAL_KEYS, socialProblems, PAGE_TYPES) for seo-audit; tests `test/socialCard.test.ts` | 37 |
| `components/organisms/DestinationMap.tsx` | Lazy destination map: place, landmarks, nearest destinations; "nearby" only within 250 km, else 3 closest (MSJ-167, MSJ-280) | 84 |
| `components/organisms/ExploreMap.tsx` | Interactive map (MSJ-250..256): ask, filters, surprise, route, guide card; starter chips + When/who sheet (MSJ-258); MSJ-307 props `placeFilters`, `hideCityList`, `onListChange`; `#trip-route` anchor; link to /map (MSJ-209) | 290 |
| `components/ExploreMapPage.tsx` | MSJ-209: /map page. Map + list of the same places (list = text alternative), kind/region filters with counts, linked selection, list follows the map, clusters, rule-based suggestions (AI label only when AI on), add the city to the trip | 230 |
| `services/mapItems.ts` | MSJ-209: pure helpers: `mapItems` (cities + places with coordinates from our data), `filterItems`, `itemCounts`, `inBounds`, `clusterItems`, `seasonOf`, `suggestCities` | 120 |
| `test/exploreMapPage.test.tsx` | MSJ-209: items from our data only, filters/counts, bounds, clusters, suggestion rules; page: list = map, linked selection, chips, no AI label/price, add city | 110 |
| `components/molecules/WhenWho.tsx` | Dates (this weekend / next week / pick) and travellers counter, kept on device (MSJ-258) | 69 |
| `components/molecules/WhereToCard.tsx` | Home "Where to?" card: SVG pins from destinations, opens the map; no Leaflet (MSJ-258) | 35 |
| `components/map/TripFlyover.tsx` | MSJ-330: "Play trip" flies the map stop to stop, then fits the route; reduced motion jumps; cancels on stop/unmount | 71 |
| `services/tripWhen.ts` | Trip dates and travellers: thisWeekend, nextWeek, sanitize, useTripWhen (localStorage mat:trip-when) (MSJ-258) | 62 |
| `components/InstallAppBanner.tsx` | Install banner, only from the 2nd visit (MSJ-171) | 69 |
| `components/LegalPage.tsx` | Privacy/terms renderer for data/legal.json (tables, draft badge) | 71 |
| `config/legal.ts` | Typed legal entity fields (data/legal-entity.json) | 27 |
| `config/social.ts` | MSJ-203: SITE_URL, shareUrl(path), DEFAULT_SHARE_IMAGE, PAGE_SHARE_IMAGES, OFFICIAL_ACCOUNTS (https only) from data/social.json; accounts empty until the owner gives the handles | 30 |
| `data/social.json` | MSJ-203: default and per-screen card photos (Commons links) + `accounts` (empty: never invent handles); read by config/social.ts and prerender | 7 |
| `data/site.json` | Brand name, site URL (single source for titles) | 6 |
| `data/sahara.json` | Sahara mode content (pre-rendered and in-app) | 43 |
| `data/legal-entity.json` | Company identity, empty until MSJ-129 | 10 |
| `data/photo-credits.json` | Commons author/licence per photo (npm run photo-credits) | 1 |
| `services/brand.ts` | BRAND, pageTitle(), HOME_TITLE | 9 |
| `services/geo.ts` | Straight-line km and nearest places | 22 |
| `services/route.ts` | Paths <-> tabs (pushState/popstate); MSJ-444: a leading /fr or /es is removed before matching; /planner?dest handled by the planner; MSJ-413/415: /experiences, /trip-planner and /tour-builder → planner; MSJ-411: /my-bookings → home (drawer); SEO-06: canonicalPathFor drops /fr or /es except on the home; ADR-019: /ar prefix (canonical always English), role-space addresses /admin(/leads|audit|plan|profiles|eco|carbon), /partner(/manage), /driver, /business(/<tool>|/manage) with no language prefix; spaceForRole, spacePathFor, isSpacePath, spaceOfPath; currentAppPath (maps a role subdomain onto its space) | 142 |
| `services/bookingRequest.ts` | MSJ-419/411: request form, validation, copy EN/FR/AR; `sendBookingRequest` → RPC `submit_booking_request` (ref + private token), e-mail fallback only if the function is not deployed; kind `chauffeur` ("Request this driver"); MSJ-110 `requestConfirmationEmail` → Edge Function booking-email (never blocks the request) | 285 |
| `services/bookingLifecycle.ts` | MSJ-412: host answer (`host_respond_booking`, admin console, host link), traveller actions, Trip Pass (.ics, OSM pin, WhatsApp), cross-sells, post-trip rating; copy EN/FR/AR | 200 |
| `components/HostReviewPage.tsx` | MSJ-421: /partner/review overlay (host link or admin list); MSJ-108: crypto payment link form under the admin list (off) | 165 |
| `services/cryptoPayments.ts` | MSJ-108: crypto payments (off): `payments_by_tokens` RPC, admin `crypto-pay` call, form checks, copy EN/FR/AR | 107 |
| `components/CryptoPayButton.tsx` | MSJ-108: payment status + "Pay in crypto" link in a My Bookings card; renders nothing while off | 35 |
| `components/CryptoPaymentAdminPanel.tsx` | MSJ-108: admin form to create a CoinGate payment page for an accepted request; hidden while off | 62 |
| `components/BookingLifecycleCard.tsx` | MSJ-422/423: actions, Trip Pass, cross-sells and rating inside a My Bookings card | 110 |
| `services/myBookings.ts` | MSJ-420/411: My Bookings stepper, private link `/my-bookings?token=`, `fetchServerStatuses` (RPC `booking_requests_by_tokens`, sha256 match), copy EN/FR/AR; on-site estimate only from a partner-confirmed price (MSJ-297) | 220 |
| `hooks/useInView.ts` | True once an element nears the viewport (lazy blocks) | 15 |
| `scripts/prerender.mjs` | Static HTML for every public page; MSJ-440: home sample itinerary (SAMPLE_TRIP id/stops, guide's first 4 things per day, crawlable "Customize this trip" link); MSJ-444: /fr/ and /es/ home (HERO_FR/HERO_ES, localised nav and footer (SEO-01: links go to /fr/ or /es/ pages only when pre-rendered, LOCAL_PAGES), `<html lang>`, reciprocal hreflang via homeAlternates); TouristTrip per guide, TravelAgency only with a confirmed address, guide author if set (MSJ-442/443); SEO-05: /map and /experiences pages; SEO-10/11: og:locale and og:image size; 404, sahara, credits, planner; honest best-time/nearby/experiences wording, guide links, Privacy choices footer link (MSJ-274/280/284/285/287); MSJ-232: app JS added by `assets/boot-*.js` after the first frame, hero serif font preloaded; MSJ-484: writes dist/app-shell.html (scripts/app-shell.mjs) from the Vite template, not in pages.json; MSJ-482: /fr/ and /es/ title + description read from data/page-meta.json (HOME_META); MSJ-203: per-page social card (og:type website/article for guides, og:image(+alt), twitter:title/description/image) from the page photo, else data/social.json pageImages/defaultImage; static "Follow us" row and Organization sameAs only when data/social.json has accounts; MSJ-501: the boot loader loads the app at once on business. | 669 |
| `scripts/prerender.mjs` | Static HTML for every public page; MSJ-440: home sample itinerary (SAMPLE_TRIP id/stops, guide's first 4 things per day, crawlable "Customize this trip" link); MSJ-444: /fr/ and /es/ home (HERO_FR/HERO_ES, localised nav and footer (SEO-01: links go to /fr/ or /es/ pages only when pre-rendered, LOCAL_PAGES), `<html lang>`, reciprocal hreflang via homeAlternates); TouristTrip per guide, TravelAgency only with a confirmed address, guide author if set (MSJ-442/443); SEO-05: /map and /experiences pages; 404, sahara, credits, planner; honest best-time/nearby/experiences wording, guide links, Privacy choices footer link (MSJ-274/280/284/285/287); MSJ-232: app JS added by `assets/boot-*.js` after the first frame, hero serif font preloaded; MSJ-484: writes dist/app-shell.html (scripts/app-shell.mjs) from the Vite template, not in pages.json; MSJ-482: /fr/ and /es/ title + description read from data/page-meta.json (HOME_META); MSJ-203: per-page social card (og:type website/article for guides, og:image(+alt), twitter:title/description/image) from the page photo, else data/social.json pageImages/defaultImage; static "Follow us" row and Organization sameAs only when data/social.json has accounts; MSJ-501: the boot loader loads the app at once on business. | 669 |
| `scripts/vercel-build.mjs` | Vercel buildCommand: branch master -> `npm run build`, other branches `build:preprod` + robots Disallow (MSJ-451) | 15 |
| `scripts/vercel-config.mjs` | Writes/checks vercel.json from firebase.json (glob map, redirects, prod vs non-prod CSP by host; ADR-019 step 2: role-subdomain host rewrite to the app shell) (MSJ-451) | 85 |
| `scripts/app-shell.mjs` | MSJ-484: appShellHtml(template, brand): neutral page for app-only addresses (brand splash, no hero, no lang, noindex, no canonical, app module script loaded at once); tests `test/appShell.test.ts` | 27 |
| `test/roleSpaces.test.ts` | ADR-019: role-space addresses, /ar prefix and canonical, shell rewrites on Firebase and Vercel | 100 |
| `test/roleSubdomains.test.ts` | ADR-019 step 2: host ⇄ space mapping, shared cookie storage, Firebase screen-address rewrites, Vercel host rewrite | 115 |
| `test/roleSpaceSplit.test.ts` | ADR-019 step 3: console tabs and menu narrowed per role space (driver, partner, business); business. and partner. top bars, badge/home (ownProduct) and no traveller features; main site and admin. unchanged | 71 |
| `test/spaceHostBoot.test.ts` | MSJ-501: space-boot.js marks only business. and partner. (and pp.) and sets their title; loaded in `<head>`; #root hidden there until mounted | 46 |
| `test/roleSpaceSplit.test.ts` | ADR-019 step 3: console tabs and menu narrowed per role space (driver, partner, business); business. top bar and no traveller features; main site and admin. unchanged | 65 |
| `test/businessHostBoot.test.ts` | MSJ-501: space-boot.js marks only business./business.pp. and sets the business title; loaded in `<head>`; #root hidden there until mounted | 37 |
| `test/appShell.test.ts` | MSJ-484: shell rewrites in firebase.json and vercel.json, generator output, built dist/app-shell.html (skipped without dist/) | 66 |
| `scripts/build-sitemap.mjs` | Sitemap from dist/pages.json, lastmod from git (MSJ-166; SEO-03: prerender.mjs counts only for pages whose copy it holds, COPY_IN_SCRIPT); MSJ-444: xhtml:link hreflang alternates for /fr/ and /es/ | 35 |
| `scripts/check-sitemap.mjs` | Checks every sitemap URL returns 200 (NODE_USE_ENV_PROXY=1) | 19 |
| `scripts/check-migrations.mjs` | MSJ-368: read-only compare of a database's migration history (Management API) with supabase/migrations by name and version; run by `.github/workflows/migrations-drift.yml`, and with `--allow-new` by `deploy-prod.yml` before `supabase db push` | - |
| `scripts/promote-prod.mjs` · `.github/workflows/promote-prod.yml` | ADR-016: lists PRs merged into preprod not yet on master, opens one promotion PR per feature into master with auto-merge (secret PROMOTION_TOKEN; report only without it); a cherry-picked PR counts as on production when its added lines are in master's files; tested in `test/promoteProd.test.ts` | - |
| `scripts/preprod-catchup.sh` | MSJ-273/295: SQL to bring the PREPROD database in step with supabase/migrations (one txn per missing file, file version recorded, idempotent) | - |
| `.github/workflows/deploy-preprod.yml` | Preprod: db push (if secrets), build:preprod, creates Hosting site moroccoaitour-pp if missing, CSP rewritten to preprod Supabase, deploy, smoke (MSJ-273) | - |
| `.github/workflows/db-scripts.yml` · `docs/runbooks/db-scripts.md` | SQL without a laptop: preprod catch-up on every migration push to `preprod` (secret SUPABASE_DB_URL_PREPROD); production runs ONE file on demand, dry run by default, after the owner approves in the GitHub app (environment `production`) | - |
| `scripts/lint-content.mjs` | Content lint (duplicates incl. alias spellings, conflicts, venue photos reused, unlinked destinations in guides, gaps) → docs/content-gaps.md | 128 |
| `scripts/content.mjs` | Shared content helpers (nameKey with place aliases MSJ-279, thingsToSee, commonsDirect) | 41 |
| `scripts/photo-credits.mjs` | Fetches Commons author/licence and original size (SEO-11: og:image size) (needs Commons access) | 37 |
| `scripts/photo-files.mjs` | Lists every photo file used, with readable de-duplicated labels for /credits (MSJ-278) | 58 |
| `scripts/e2e.mjs` | 8 journeys + axe (local or E2E_BASE) | 159 |
| `e2e/prod-smoke.spec.ts` | Playwright smoke of key routes (MSJ-156) | 74 |
| `e2e/consent.spec.ts` | Playwright: no analytics before consent (MSJ-163) | 53 |
| `playwright.config.ts` | Playwright config, baseURL from E2E_BASE | 17 |
| `supabase/migrations/20261201000008_owner_admin.sql` | Owner admin role (NOT applied: owner runs it) | 7 |
| `supabase/migrations/20261201000009_booking_adult_confirmation.sql` | 18+ confirmation on bookings (applied) | 27 |
| `supabase/migrations/20261201000010_analytics_plan_from_destination.sql` | Allows plan_from_destination event (applied) | 6 |
| `services/fx.ts` | Live MAD/EUR/USD rates (ExchangeRate-API, cached 24h) with fallback | 53 |
| `services/csvImport.ts` | Expense CSV import parser (MSJ-77) | 59 |
| `services/expenseExport.ts` | Export columns/template, CSV for Excel, totals (MSJ-39/71) | 48 |
| `services/splitCosts.ts` | Group cost split: shares and fewest transfers (MSJ-54) | 33 |
| `services/experiments.ts` | A/B variants, consent-gated exposure (MSJ-79) | 46 |
| `data/experiments.json` | Experiment registry (all off by default) | 8 |
| `components/FeedbackDialog.tsx` | Rate Morocco AI Tour dialog (MSJ-61); rendered on `<body>` via portal so the assistant button cannot cover it (MSJ-351) | 70 |
| `test/footerDialogsPortal.test.tsx` | MSJ-351: the feedback, About and Host dialogs are not inside the footer's stacking context | 30 |
| `components/AdminCompanies.tsx` | Admin: companies and invites (MSJ-40) | 100 |
| `components/ExpenseExportDialog.tsx` | Export dialog and printable report | 90 |
| `components/SplitCostsDialog.tsx` | Split costs with your group | 50 |
| `components/molecules/CompanyPolicyCard.tsx` | Company travel limits editor (MSJ-16) | 106 |
| `scripts/deploy.sh` | Build, deploy, smoke test, auto rollback | 23 |
| `supabase/tests/rls_isolation.sql` | Rolled-back RLS/storage isolation checks | 66 |
| `.github/workflows/ci.yml` | CI: lint, unit, build, e2e (runs once on GitHub) | 30 |
| `.github/workflows/edge-tests.yml` | MSJ-489: `deno test` on supabase/functions/ai on every push and PR; Gemini faked, no secret | 20 |
| `docs/HANDOVER.md` | Handover and deployment guide | 47 |
| `docs/security/review-s2.md` | Security review S2-09 | 51 |
| `docs/gates/TRL6.md` | TRL6 gate check | 14 |
| `services/vat.ts` | VAT report helpers (MSJ-34): map `vat_lines` rows, periods, totals, CSV, ICE validation | 120 |
| `supabase/migrations/20261203000024_vat_report.sql` | `vat_rules` (CGI 2026 rates and art. 106 exclusions), `expenses.supplier_ice`, view `vat_lines` (MSJ-34) | 70 |
| `supabase/tests/shim.sql` · `run-local.sh` | Replay all migrations on local Postgres 16 and run SQL suites (`sudo -u postgres bash supabase/tests/run-local.sh <test.sql>`) | 90 |
| `supabase/tests/vat_msj34_test.sql` | VAT rules and view: 17 checks (rates, art. 106, ICE, isolation) | 90 |
| `scripts/seo-audit.mjs` | Static SEO crawl of dist/ (MSJ-210); SEO-01: a /fr/ or /es/ link must point to a pre-rendered page; MSJ-444: slash canonicals allowed + content guards: no price/offer/rating/review in JSON-LD (MSJ-442), stale template, best-time promise, Imperial City, theme keys, Special:FilePath (MSJ-274/275/278/281/283); runs in CI; MSJ-484: skips dist/app-shell.html; MSJ-203: social card on every page and on the 6 shared page types (rules in scripts/social-card.mjs) | 171 |
| `scripts/lighthouse-prod.mjs` | Lighthouse mobile on 10 production pages (MSJ-210), with LCP and layout-shift culprits in the log (SEO-04b); run by `.github/workflows/qualify.yml` | 70 |
| `scripts/load/k6-trl8.js` | k6 load test, 50 users, Spark-quota safe (MSJ-66); run by `.github/workflows/qualify.yml` | 100 |
| `services/quickTrips.ts` | Decide fast (MSJ-237): 3 ready-made trips, SAMPLE_TRIP (MSJ-440 home sample, Marrakech → Aït Ben Haddou → Merzouga, found by readyTrip() but not in READY_TRIPS), 5 moods + 4 youth moods (YOUTH_MOODS) (real cities and tags), Surprise picker (no repeat of last 5), teaser, best season from climate data | 110 |
| `services/mapQuery.ts` | Map brain (MSJ-250/253): offline question matching, filters, nearest-neighbour route over data/morocco.json; no AI | 139 |
| `components/QuickStart.tsx` | One-tap trip panel on home and planner: moods, Surprise me reveal, Build my trip now, 3 ready-made trips (MSJ-238/239/241) | 150 |
| `components/SampleItineraryPreview.tsx` | MSJ-440 home sample itinerary under the hero: SAMPLE_TRIP days from guideItinerary() over data/morocco.json, day tabs, no prices, labelled "from our travel guide" while AI is off (aiKey sample.label/.note); "Customize this trip" link /planner?trip=<id>&edit=1 pre-fills the planner; strings sample.* in i18n EN/FR/ES/AR; test test/sampleItinerary.test.tsx | 125 |
| `components/TrustStrip.tsx` | Home trust section: four promises the product keeps (free to plan, requests not payments, credited photos, offline) and traveller quotes from `data/testimonials.json` only when complete and consented; hidden when empty (MSJ-391) | 80 |
| `data/testimonials.json` | Real, consented traveller quotes for TrustStrip (quote, name, from, date YYYY-MM, source). Empty until real reviews exist (MSJ-391) | - |
| `components/DarijaCard.tsx` · `data/darija.json` | Darija phrase of the day, 30 phrases, pronunciation; draft until native proofreading (MSJ-243, MSJ-207) | 60 |
| `components/map/RouteAnimation.tsx` | Route that draws itself + numbered stop pins ("1–3"), CSS only, reduced-motion aware (MSJ-242) | 90 |
| `docs/brand/voice.md` | Host voice rules and before/after examples (MSJ-240) | 40 |
| `services/delight.ts` | Live Morocco clock (time zone, part of day), passport stamps and `visitedCities` from the visitor's own saves (MSJ-245/247/355); `newlyUnlocked(stamps, {silentFirst})` records a first look silently (MSJ-358) | 100 |
| `components/MoroccoClock.tsx` | "It's 7:40 PM in Morocco: …" line, home and destination pages (MSJ-247) | 30 |
| `components/PassportStamps.tsx` | My Morocco passport: region and first-step stamps, compact line or full grid (profile); reads `useExplorerData` or takes it as `data` (MSJ-245/355); new stamp uses `.stamp-press`, waits for status ready, first look silent (MSJ-358) | 85 |
| `hooks/useExplorerData.ts` | The one read of the visitor's own passport data (roadmap, last plan, Sahara pack, saved trips): stamps, placeIds, rank input, `status` loading/ready/error. Build quests (MSJ-356), share card (MSJ-357) and unlock moments (MSJ-358) on it (MSJ-355) | 85 |
| `services/explorer.ts` | `explorerRank(input)`: pure rank ladder curious, medina, atlas, sahara, caravan; progress 0..1, stampsToNext, missing; MOUNTAIN_PLACES/DESERT_PLACES (MSJ-355); tests `test/explorer.test.ts`, `test/explorerRank.test.tsx` | 80 |
| `components/ExplorerRank.tsx` | Explorer rank card on the profile: Zellige badge (ExplorerBadge), SVG progress ring (progressbar, RTL mirrored), "N stamps to X", rank ladder, start prompt at zero (MSJ-355); header holds `SoundToggle` (MSJ-358) | 150 |
| `services/quests.ts` | `computeQuests(input)`: pure quest progress (blue-pearl, imperial x4, dunes = Sahara pack, atlantic any of 3, high-atlas) → id, done, total, complete, nextPlaceId; tests `test/quests.test.ts` (MSJ-356) | 45 |
| `components/ExplorerQuests.tsx` | Quest cards on the profile between rank and passport: emoji, line, progress bar + text, imperial step chips, completed state, ≥44px link to /destinations/<slug> or /sahara via history push; takes `data` (MSJ-356); optional `fresh` quests get a "Well done" note with `.stamp-press` (MSJ-358); tests `test/explorerQuests.test.tsx` | 140 |
| `components/ExplorerBadge.tsx` | Zellige rank badge SVG, extracted from ExplorerRank; geometry from `badgeShape` (MSJ-357) | 25 |
| `components/ExplorerShare.tsx` | Profile card under quests: 9:16 preview of the share image, "Show my name" box (off, only if the account has a name), Share button (≥44px), status/alert text; hidden with no rank (MSJ-357); section id `explorer-share`, focusable target of the banner button; Share button stays enabled in error and retries (MSJ-358); tests `test/explorerShare.test.tsx` | 120 |
| `services/explorerCard.ts` | Explorer card 1080×1920 PNG: pure `cardLayout` (safe area, RTL, no email), `badgeShape`, `drawExplorerCard` (canvas), `shareExplorerCard` (navigator.share files or download); no upload (MSJ-357); tests `test/explorerCard.test.ts` | 190 |
| `scripts/preview/quests.html` · `.tsx` | Dev-only preview of rank + quests, `?stage=none..all|error|loading&lang=fr` (MSJ-356 audit) | 35 |
| `scripts/preview/explorer.html` · `.tsx` | Dev-only preview of the rank at each stage, `?stage=none..caravan|error&lang=fr` (MSJ-355 audit) | 30 |
| `services/moments.ts` | `computeMoments(prev, cur)` pure: rank-up and quest-complete moments + next seen state; silent first visit, nothing while loading/error/cities not ready, never goes down; `readSeen`/`writeSeen` (localStorage `mat_explorer_seen_v1`); tests `test/moments.test.ts` (MSJ-358) | 70 |
| `services/chime.ts` | Brass chime made with Web Audio (no file); muted by default (`mat_explorer_sound_v1`); plays only after a user gesture (first tap/key or the toggle tap) (MSJ-358) | 70 |
| `hooks/useMoments.ts` | Reads `computeMoments` once on the profile: `rankUp`, finished `quests`, `dismissRank`; stores the seen state, plays the chime if on (MSJ-358) | 40 |
| `components/ExplorerMoments.tsx` | Rank-up banner on top of the profile: badge, "You're now <rank>!", Share my card (scrolls to and focuses `#explorer-share`), 44px dismiss; always-mounted `role=status`; sr-only quest announcement (MSJ-358); tests `test/explorerMoments.test.tsx` | 65 |
| `components/SoundToggle.tsx` | Celebration chime toggle (≥44px, aria-pressed, On/Off word, off by default, tap plays a sample) (MSJ-358) | 30 |
| `scripts/preview/moments.html` · `.tsx` | Dev-only preview of banner + rank + quest note, `?lang=ar` (MSJ-358 audit) | 30 |
| `scripts/preview/card.html` · `.tsx` | Dev-only preview of the share card section, `?stage=some|all|none|error&lang=ar` (MSJ-357 audit) | 40 |
| `services/postcard.ts` | Itinerary postcard: canvas 1080×1350 JPEG, theme from the route, Web Share or download (MSJ-244) | 130 |
| `services/senses.ts` · `data/senses.json` | One sensory line per destination, EN/FR/AR; draft until owner fact check (MSJ-246) | 15 |
| `services/hiddenGems.ts` · `components/HiddenGemCard.tsx` · `components/AdminHiddenGem.tsx` | Hidden gem of the week: read current, admin schedules; card hidden when none (MSJ-248) | 150 |
| `supabase/migrations/20261203000025_hidden_gems.sql` | `hidden_gems` table, RLS: public reads published started gems, admins write (MSJ-248); tests `supabase/tests/hidden_gems_msj248_test.sql` 5/5 | 35 |
| `supabase/migrations/20261204000026_places_camp_and_venue_photos.sql` | 'Camp' place type, venue photos cleared, one spelling per place, Historic Town type (MSJ-277/279/281/287). Applied in production 2026-12-04 | 25 |
| `supabase/migrations/20261204000027_partners_listings_calendars.sql` | Booking inventory (MSJ-259): partners, partner_private (contact), partner_members, listings (partner price), listing_days; RLS one policy per role, guards; tests `supabase/tests/partners_msj259_test.sql` 22/22. NOT applied: owner approval | 152 |
| `supabase/migrations/20261204000028_booking_status_declined_expired.sql` | booking_status gains declined, expired (MSJ-260/261). NOT applied: owner approval | 5 |
| `supabase/migrations/20261204000029_request_booking_rpc.sql` | bookings listing/date columns; `request_booking` (locks days, price from listing, instant→confirmed / request→pending+expires_at); units back on cancel/decline/expire; `availability_summary` (instant/request/none). Tests: booking_msj260_test.sql 17/17, booking_race.sh (50 parallel → 1). NOT applied | 143 |
| `scripts/site-crawl.mjs` | Playwright phone crawl (390x844): dead links, broken images, alt, horizontal scroll, tap targets, console errors, invented numbers (MSJ-305); `crawl` job in deploy-prod.yml (MSJ-288) and on every PR in ci.yml (`CRAWL_ONLY=invented-number`) | 130 |
| `scripts/hardcoded-strings.mjs` | MSJ-205: heuristic scan for hard-coded English in components (JSX text, placeholder/aria-label/title/alt, toasts); `--baseline` writes `test/fixtures/hardcoded-strings-baseline.json` | 45 |
| `scripts/ux-shots.mjs` | MSJ-306: before/after screenshots at 390×844 and 1366×850 + page height in phone screens (`npm run ux:shots -- <label> /path…`) | 40 |
| `scripts/invented-numbers.mjs` | MSJ-305 failure library: pattern table (price, rating, review, trust badge, availability, user counts) + `findInventedNumbers`; allow-list `/pricing` and `[data-price-verified]` | 45 |
| `test/uxDefinitionOfDone.test.ts` | MSJ-306: PR template, frontend agent and CONTRIBUTING keep the UX definition of done | 30 |
| `test/fixtures/hardcoded-strings-baseline.json` | MSJ-205: per-file count of hard-coded strings (ratchet baseline) | 50 |
| `test/hardcodedStrings.test.ts` | MSJ-205 ratchet: translated files stay at zero, no file gains hard-coded strings; Arabic strings have no Latin letters (allow-list: brand, OSM/CARTO, Google) | 55 |
| `test/arabicNoLatin.test.ts` | MSJ-205: every Arabic dictionary (i18n.ar, i18nFlow/i18nBusiness ar, booking lifecycle/request/my-bookings ar) has no Latin letters outside the allow-list (placeholders, URLs, emails, MAD/EUR/USD/GBP, OpenStreetMap/CARTO) and uses Arabic punctuation | 75 |
| `test/bookingLifecycleMsj412.test.ts` | MSJ-412: traveller actions, .ics, map/WhatsApp links, cross-sells, rating window, host validation, 054 merge | 120 |
| `test/guestBookingMsj411.test.ts` | MSJ-411: server submit, e-mail fallback, errors shown, private link, status merge, link from another device | 110 |
| `test/bookingRequestModal.test.tsx` | MSJ-328: brand colours, no "$"/total/promised reply time, amount 0 for an unverified price | 45 |
| `test/designTokens.test.tsx` | MSJ-310: no stray red/purple link or button colours on the 6 screens, tokens exist, one logo, no fake AI auto-fill | 50 |
| `test/navigationSignifiers.test.tsx` | MSJ-309: strip arrow shows only on overflow and scrolls a screen; trip bar event | 60 |
| `test/destinationsList.test.tsx` | MSJ-307: 12 cards + show all, no city twice, type chips with counts, sticky trip bar, no empty Budget; filter counts | 90 |
| `test/requestsPanel.test.tsx` | MSJ-308: no purchase wording or seed price, empty state, visitor sign-in, 18+ check, send + next steps, partial failure | 90 |
| `test/inventedNumbers.test.ts` | MSJ-305: every pattern has a failing case; false positives kept as passing cases | 60 |
| `test/aiRateLimit.test.ts` | MSJ-266: forged X-Forwarded-For, limits, fail closed | 41 |
| `test/ExploreMapMarkers.test.tsx` | MSJ-267: one marker per city after the live city list replaces the bundled one | 33 |
| `test/fitToPoints.test.tsx` | MSJ-505: first fit jumps, later fits animate (no zoom animation left on a removed map) | 29 |
| `test/TripFlyover.test.tsx` | MSJ-330: flyover order, done callback, cancel on unmount, reduced-motion path | 74 |
| `config/environment.ts` | `APP_ENV` from `VITE_APP_ENV` (development / preprod / production), labels (ADR-013) | 25 |
| `config/features.ts` | Feature matrix: screen → environments + IAM permission; `featureOn`, `featureAllowed` (MSJ-291); `crypto_payments` off everywhere (MSJ-108); MSJ-332 `contact_form`, `leads`, `admin.agents` in development + preprod only (need migration 033) | 54 |
| `services/iam.ts` | Permission keys, `can()`, `loadMyPermissions()` (RPC my_permissions), IAM config read/write (MSJ-291); Permission keys (incl. `leads.read_all`, `support.manage`), `can()`, `loadMyPermissions()` (RPC my_permissions), IAM config read/write (MSJ-291); MSJ-332 `mySupportTeam()` (own support_agents row) and `isSupportStaff()` | 82 |
| `components/AdminIam.tsx` | Admin console tab "IAM & environments": admins, feature matrix, role × permission map (MSJ-291) | 125 |
| `components/atoms/EnvBanner.tsx` | Environment pill on non-production builds (ADR-013) | 15 |
| `components/BusinessPlanPage.tsx` | Admin-only business plan, loaded from `internal_documents` (RLS `business_plan.read`), block renderer, Edit button with `business_plan.edit` (MSJ-292) | 110 |
| `components/BusinessPlanEditor.tsx` | Structured editor: sections, paragraphs, lists, checklists, tables; history + restore; stale-copy error (MSJ-292) | 250 |
| `services/internalDocs.ts` | Internal docs: load, `save_internal_document` RPC, versions, `docProblems` (same rules as migration 032) | 80 |
| `supabase/migrations/20261204000032_internal_documents_editor.sql` | Body shape check, `internal_document_versions` history, `save_internal_document()` with stale-copy check (MSJ-292) | 110 |
| `supabase/tests/doc_editor_msj292_test.sql` | 12 checks: save, stale copy refused, bad shape refused, history, permissions | 55 |
| `supabase/migrations/20261205000033_support_leads.sql` | Support and lead contact (MSJ-319): `support_agents`, `leads` (state machine, routing by sender, SLA due time), append-only `lead_contacts`; RPCs `submit_lead`, `staff_record_lead`, `assign_lead`, `log_lead_contact`, `move_lead`, `lead_sla_breaches`; hourly SLA alert + 24-month purge (pg_cron). NOT applied: owner approval | 390 |
| `supabase/tests/leads_msj319_test.sql` | 48 checks: routing, SLA hours, visibility per team, transitions, hand-over, append-only log, SLA alert once, abuse limit | 150 |
| `docs/runbooks/support-leads.md` | Who answers what, state and sequence diagrams (Mermaid), daily founder routine, API table | 95 |
| `docs/runbooks/migration-history.md` · `supabase/ops/msj368_*` | MSJ-368: prod history repair (SQL + rollback + snapshot + local rehearsal), snapshot 2026-12-08 (50 rows, nothing pending), rule for future prod migrations | - |
| `test/BusinessPlanEditor.test.tsx` | Editor: permission gate, edit + save, new section, stale error, restore | 110 |
| `supabase/migrations/20261204000030_iam.sql` | IAM: permissions, role map, `has_permission`, `my_permissions`, admin allow-list (only m.chaabani@enim.ac.ma), guards (MSJ-291). Applied in production 2026-12-04 | 170 |
| `supabase/migrations/20261204000031_internal_documents.sql` | `internal_documents` + business plan content behind IAM (MSJ-292). Applied in production 2026-12-04 | 40 |
| `supabase/tests/iam_msj291_test.sql` | 20 checks: sole admin, allow-list, admin-only permissions, IAM RLS, business plan RLS | 70 |
| `supabase/config.toml` | Supabase CLI config for CI (`db push --include-seed`) | 10 |
| `test/iamEnvironments.test.tsx` | Environments, feature matrix, admin-only view as, business plan from the database | 95 |
| `docs/ENVIRONMENTS.md` · `CONTRIBUTING.md` · `.github/{CODEOWNERS,pull_request_template.md,dependabot.yml}` | Environments, branch/PR flow, repo organisation (MSJ-290) | — |
| `scripts/branch-policy.mjs` · `.github/workflows/{branch-policy,prune-branches}.yml` · `.github/rulesets/*.json` | MSJ-290: branch name / PR title / promotion rules checked on every PR (`Branch policy` check); manual merged-branch cleanup (dry run by default); importable rulesets that make CI, database, Branch policy and Feature gate required on master and preprod; tested in `test/branchPolicy.test.ts` | — |
| `config/seasons.ts` | Youth section: season from date (summer = Marhaba window, winter Dec-Mar) and mood order (MSJ-340) | 30 |
| `components/YouthSection.tsx` | Youth card on home behind flag `youth` (preprod only): 4 season moods, 18+ note, notify fake door (MSJ-336) | 62 |
| `test/youth.test.tsx` | Youth moods use real tags, seasons, flag off in production, tap calls onMood | 50 |
| `supabase/migrations/20261205000034_youth_analytics_events.sql` | Allows 4 youth_* analytics events (MSJ-342, applied to preprod project 2026-12-05; production waits for the owner) | 8 |
| `services/pricing.ts` | MSJ-297: `canShowPrice`/`priceText`/`confirmedPrice` (the only way to read a price for display or arithmetic); seed prices never shown ("Price on request") until a partner confirms one | 20 |
| `test/pricing.test.ts` · `test/experienceCard.test.tsx` | Failure library: no invented price, rating or review on any card (MSJ-297, MSJ-303) | 60 |
| `test/ciRegression.test.ts` | Failure library (MSJ-296): CI database job uses the runner Postgres 16 (PGDG fallback only), replays the MSJ-291 IAM tests; e2e journey 9 stays the visitor check | 30 |
| `components/ConsentBanner.tsx` | Consent choice; compact bar on phones so the main action stays visible (MSJ-299); names Google Analytics when GA is on (ADR-017) | 33 |
| `components/HeroCarousel.tsx` | Home banner: H1 value proposition + value line, slide name as caption (MSJ-298) | 110 |
| `docs/ux/2026-12-04-norman-audit.md` | Don Norman audit of the site, score 5/10, MSJ-297..303 | 110 |
| `.claude/skills/` | Project skills: don-norman-principles-audit, ui-design-review, ui-ux-pro-max (see README there) | - |
| `services/storyCard.ts` | Youth story card: canvas 1080×1920 JPEG, theme from youth mood or route, 5 stops max, safe zone (MSJ-343) | 85 |
| `test/storyCard.test.ts` | Story size 9:16, theme choice, stop lines, route inside safe zone | 40 |


## Company tools (Perk benchmark, epic MSJ-217, 2026-12-05)
| `components/business/BusinessHub.tsx` | MSJ-217 "Company tools" hub: a card per tool (audience chip only for restricted tools), open/back with focus move; lazy-loaded from SpendManagement | 85 |
| `components/business/BusinessFooter.tsx` | Footer of business. and partner.moroccoaitour.com: brand, space name (nameKey), privacy and terms only (no traveller links) | 23 |
| `components/business/tools.ts` | Tool registry and who sees each (everyone / managers / finance); the database still decides every right | 48 |
| `components/business/ui.tsx` | Shared bits: live StatusLine, Section, labelled Field/SelectField (min-w-0), inline ConfirmRemove, ReadOnlyNote | 82 |
| `components/business/PolicyGroupsPanel.tsx` | MSJ-219 policy groups, member assignment (name labels the select), blocked places | 177 |
| `components/business/CardSpendPanel.tsx` | MSJ-220 card charges, pause rule, entry + CSV import (refuses full card numbers), waiting list; cardholder paused banner | 207 |
| `components/business/PerDiemPanel.tsx` | MSJ-221 work trips + one-tap per diem, mileage with preview (optional OSRM), finance rates with source | 236 |
| `components/business/SpendDashboardPanel.tsx` | MSJ-222 KPIs + labelled bars + data table (spend_dashboard), cost centres with ERP codes, report schedules, CSV now | 213 |
| `components/business/InvoicesPanel.tsx` | MSJ-223 supplier invoices: submit with file, duplicate warning then send anyway, approve/reject, flags; AI read only when AI on (MSJ-224) | 202 |
| `components/business/DutyOfCarePanel.tsx` | MSJ-225 who travels where (company_travellers), SVG pins, tap-to-call numbers, official advisories, own opt-out | 131 |
| `components/business/SecurityPanel.tsx` | MSJ-226 TOTP enrolment (QR/key), devices, admin switch for required 2FA | 99 |
| `components/business/MfaChallenge.tsx` | MSJ-226 asks for the authenticator code after a password sign-in (aal1 -> aal2); mounted in App | 65 |
| `components/business/McpConnectorPanel.tsx` | MSJ-227 connector address, steps, what it can read, limits | 42 |
| `components/business/OAuthConsent.tsx` | MSJ-227 OAuth consent page at /oauth/consent (Supabase Auth OAuth 2.1 server); rendered by index.tsx without the app shell | 73 |
| `services/businessService.ts` | MSJ-217 data access for the company tools (policy, cards, rates/trips, spend, invoices, duty) + helpers (withErpCodes, groupByCity) | 318 |
| `services/i18n.es.ts` | MSJ-444 Spanish dictionary (lazy chunk via LOADERS in services/i18n.ts; `/es/` path prefix sets the language); company tools (i18nBusiness) and flow strings in es fall back to English where not yet translated; MSJ-482 `meta.*` keys (home from data/page-meta.json) | 916 keys |
| `services/i18n.fr.ts` · `services/i18n.ar.ts` | MSJ-232 French and Arabic dictionaries, lazy chunks loaded by `loadLang()` in services/i18n.ts (tests preload them in test/setup.ts); MSJ-482 `meta.*` tab titles (fr home from data/page-meta.json) | 643 |
| `services/i18nBusiness.ts` | MSJ-217 EN/FR/AR strings for the company tools, money() formatter, useBizI18n; completeness test test/i18nBusiness.test.ts | 989 |
| `services/cardMatching.ts` | MSJ-220 matching rule (mirrors SQL), overdue charges, card CSV parser | 77 |
| `services/perDiem.ts` | MSJ-221 per diem days/rate/amount, mileage amount, routeKm (self-hosted OSRM via VITE_ROUTER_URL) | 46 |
| `services/duplicates.ts` | MSJ-223 duplicate rule (same file / number / supplier+amount+date), flagDuplicates, sha256Hex | 34 |
| `services/mfa.ts` | MSJ-226 Supabase Auth MFA helpers (factors, enrol, verify, remove, status, enforcement) | 56 |
| `supabase/migrations/20261205000040_policy_groups.sql` | MSJ-219 policy_groups, blocked_properties, group-aware policy check, booking block. NOT applied: owner approval | 181 |
| `supabase/migrations/20261205000041_card_transactions.sql` | MSJ-220 card_transactions, company_card_rules, matching + receipt block triggers, daily cron. NOT applied | 214 |
| `supabase/migrations/20261205000042_per_diem_mileage.sql` | MSJ-221 per_diem_rates, company_expense_rates, business_trips, claim_per_diem/claim_mileage. NOT applied | 193 |
| `supabase/migrations/20261205000043_cost_centres_reports.sql` | MSJ-222 cost_centres, spend_dashboard(), report_schedules. NOT applied | 103 |
| `supabase/migrations/20261205000044_supplier_invoices.sql` | MSJ-223 invoices bucket + table, routing, decide_invoice, duplicate finders. NOT applied | 162 |
| `supabase/migrations/20261205000045_duty_of_care.sql` | MSJ-225 duty_of_care_opt_out, company_travellers(). NOT applied | 38 |
| `supabase/migrations/20261205000046_mfa_enforcement.sql` | MSJ-226 aal2 gate on is_admin / is_super_admin / finance role, safe switch. NOT applied | 75 |
| `supabase/migrations/20261205000047_mcp_calls.sql` | MSJ-227 mcp_calls + log_mcp_call (rate limit, audit, 90 days). NOT applied | 41 |
| `supabase/tests/policy_groups_msj219_test.sql` | 22 checks | 95 |
| `supabase/tests/card_transactions_msj220_test.sql` | 26 checks | 120 |
| `supabase/tests/per_diem_mileage_msj221_test.sql` | 24 checks | 102 |
| `supabase/tests/cost_centres_msj222_test.sql` | 19 checks (figures = raw sums, RLS) | 92 |
| `supabase/tests/supplier_invoices_msj223_test.sql` | 31 checks | 115 |
| `supabase/tests/duty_of_care_msj225_test.sql` | 10 checks | 59 |
| `supabase/tests/mfa_msj226_test.sql` | 18 checks | 73 |
| `supabase/tests/mcp_msj227_test.sql` | 11 checks | 66 |
| `supabase/functions/spend-report/` | MSJ-222 scheduled CSV reports (cron secret, Resend); pure report.ts tested by test/spendReport.test.ts | - |
| `supabase/functions/booking-email/` | MSJ-110 booking e-mails (browser call with ref+token, 10-min cron for status changes and founder alerts; Resend; booking_email_log); MSJ-513: day-before reminder for confirmed trips (from 8:00 Morocco time, meeting point + host WhatsApp, event `reminder`); pure emails.ts tested by test/bookingEmailsMsj110.test.ts and test/bookingReminderMsj513.test.ts | - |
| `supabase/functions/weekly-report/` | MSJ-121 Monday metrics e-mail from weekly_metrics (cron secret, Resend); pure report.ts tested by test/weeklyReportMsj121.test.ts | - |
| `supabase/functions/ai/receipt.ts` | MSJ-224 receipt schema/prompt, normalizeReceipt, paid-tier gate (GEMINI_PAID_TIER) | 69 |
| `supabase/functions/mcp/` | MSJ-227 read-only MCP server (caller token only); protocol in server.ts tested by test/mcpServer.test.ts | - |
| `supabase/functions/crypto-pay/` | MSJ-108 CoinGate hosted checkout (off unless CRYPTO_PAYMENTS_ENABLED): admin create + webhook (token + API read-back); pure coingate.ts tested by test/cryptoPay.test.ts | - |
| `data/advisories.json` | MSJ-225 official travel advice links (GOV.UK, US State Dept, France Diplomatie), checked 2026-12-05 | 9 |
| `scripts/receipt-accuracy.mjs` | MSJ-224 accuracy check (20+ receipts, thresholds) before switching receipt reading on | 51 |
| `scripts/preview/business.html` | Dev-only preview of the company tools with sample data (screenshots, audits); not built | 3 |
| `docs/ux/2026-12-05-company-tools-norman-audit.md` | Norman audit of the company tools, 8.5/10 (corporate area was ~6/10) | 85 |
| `docs/security/processing-register.md` | Draft register of processing for the CNDP filing (MSJ-185): P1-P7 from MSJ-217 | 26 |
| `docs/runbooks/mileage-routing.md · spend-reports.md · receipt-ai.md · mfa-recovery.md · mcp-connector.md · booking-emails.md · weekly-report.md` | Owner set-up and recovery for MSJ-221/222/224/226/227/110/121 | - |
| `scripts/dead-buttons.mjs` | MSJ-386: lists every `<button>` in components/ and App.tsx with no onClick/submit/spread/disabled; `npm run lint:buttons`; also `cursor-pointer` elements without onClick (findDeadCards); run in CI by `test/deadButtons.test.ts` | 75 |
| `scripts/click-every-button.mjs` | MSJ-386 (b): Playwright clicks every visible button on /, /destinations, a city, /planner; fails if nothing changes (URL, dialog, popup, DOM); CI step after e2e; `npm run e2e:buttons` | 95 |
| `services/i18nFlow.ts` | Epics MSJ-409..412 strings (EN/FR/AR): header, handoff, planner tabs, catalogue, trip draft, requests, bookings, host console, trip pass; `useFlowI18n`; tests `test/flowEpic409.test.tsx` | 892 |
| `services/catalog.ts` | MSJ-413/414: one Experiences & Riads catalogue (riads, treks, food, events and activities, all from data/morocco.json since MSJ-378), category/city filter, `?category=&city=` query; category `chauffeurs` (filled from the database by services/chauffeurs.ts) | 103 |
| `services/guidePlans.ts` | MSJ-415: cities and days behind each travel guide, read from data/guides.json `plan` (MSJ-442), for "Load This Itinerary Into Trip Planner" (`?guide=<slug>`) | 13 |
| `components/ExperiencesHub.tsx` | MSJ-413/414: /experiences page, category pills + city picker kept in the URL, trip-context banner with "Show All Morocco"; published car-with-driver offers as the "Car with driver" category, request kind `chauffeur` | 172 |
| `services/chauffeurs.ts` | Car rental with a chauffeur: catalogue rows → cards (`toChauffeurItems`), honest numbers (`reviewSummary`, `isShowableExternal`, `platformLabel`), chauffeur console (profile, offers, requests RPCs) and admin calls (create, publish, papers checked, external ratings, review moderation); tests `test/chauffeurs.test.tsx`; MSJ-511/512/514: offer terms and facts (`facts`) and the 3 newest review texts (`latestReviews`) on the card, console reads/writes the fact columns, falls back to the older columns on a database without migration 20261219000100 | 371 |
| `services/chauffeurs.ts` | Car rental with a chauffeur: catalogue rows → cards (`toChauffeurItems`), honest numbers (`reviewSummary`, `isShowableExternal`, `platformLabel`), chauffeur console (profile, offers, requests RPCs) and admin calls (create, publish, papers checked, external ratings, review moderation); tests `test/chauffeurs.test.tsx` | 371 |
| `services/carRentals.ts` | Self-drive car rental: Hertz and Budget (official https Morocco pages, office cities checked 2026-12-19), copy in EN/FR/ES/AR; RAC not listed (no Morocco office found); no prices, no booking; tests `test/carRentals.test.tsx` | 60 |
| `components/CarRentalLinks.tsx` | Section at the end of the Experiences hub: one card per self-drive company with an external link (new tab); no prices or ratings | 45 |
| `services/i18nChauffeur.ts` | Chauffeur card, console and admin strings EN/FR/ES/AR; `useChauffeurI18n` | 452 |
| `components/molecules/ChauffeurCardFacts.tsx` | Driver card facts: vehicle, seats, languages, papers checked, driver's own price or "on request", verified reviews, external ratings labelled with platform, date and source link; MSJ-511/512/514: duration, group, included / not included, access (only when set), cancellation terms (or "confirmed by the partner"), "Read the reviews" list | 62 |
| `components/ChauffeurConsole.tsx` | Chauffeur console (role `chauffeur`): own profile, offers, requests (accept / propose dates / decline), published reviews | 288 |
| `components/AdminChauffeurs.tsx` | Admin Chauffeurs tab: create a chauffeur and link the driver account, publish, licence/insurance checked, external ratings entry, review moderation | 202 |
| `components/PlannerWorkspace.tsx` | MSJ-415: /planner (also /trip-planner, /tour-builder) with two tabs, Travel Advisor (ItineraryGenerator) and Day-by-Day Builder (TourBuilder); header lists the trip's cities; ?guide= / ?cities= / ?mode=builder; MSJ-203: "Share this route" (public /planner?cities=… link) when the trip has cities | 135 |
| `supabase/migrations/20261207000055_harden_security_definer.sql` | MSJ-371 follow-up: no default EXECUTE for PUBLIC/anon on new public functions, anon revoked on signed-in RPCs, find_duplicate_invoices hides colleagues' invoice details, submit_booking_request payload + global rate caps, COMMENT on the 6 public-by-design RPCs (applied in prod, 2026-12-08 check) | 150 |
| `supabase/migrations/20261211230000_chauffeur_role.sql` | Adds `chauffeur` to `app_role` (own migration: a new enum value cannot be used in the same transaction). Not applied to prod | 5 |
| `supabase/migrations/20261211230001_chauffeur_rentals_reviews.sql` | Car rental with a chauffeur: partner kind `chauffeur`, listing/offer kind `car_with_driver`, role + membership sync, `chauffeur_profiles`, `external_ratings` (admin-entered, https source, date), request kind `chauffeur` linked to the driver, `partner_reviews` with admin moderation, chauffeur and admin RPCs (signed-in only). Not applied to prod; rollback in `supabase/rollback/`; tests `supabase/tests/chauffeur_rentals_test.sql` | 393 |
| `supabase/tests/security_definer_msj371_test.sql` | Checks for 055: anon grants, default privileges, guest caps, duplicate masking (14 checks) | 85 |
| `components/ProfilePage.tsx` | Signed-in traveller profile: name, country, bio, travel style, interests, budget, language; who travels and reason for the trip chips (planner words via services/i18n, EN/FR/ES/AR, 44px, aria-pressed, tap again to clear, MSJ-488); explorer panels | 190 |
| `supabase/migrations/20261212000200_profile_travel_party_reason.sql` | MSJ-488: `profiles.travel_party` (solo/couple/family/friends) and `trip_reason` (holiday/family_visit/spiritual), nullable, CHECK = planner values; no new grant (own row via profiles_update RLS); idempotent; rollback `supabase/rollback/20261212000200_profile_travel_party_reason.rollback.sql`. Preprod by CI, production by the owner | 20 |
| `supabase/tests/profile_trip_context_msj488_test.sql` | Checks for MSJ-488: columns, CHECK values, owner saves/clears, other user and anon refused (12 checks) | 70 |
| `test/profileTripContext.test.tsx` | MSJ-488: session maps/saves travelParty/tripReason, profile chips in EN/FR/ES/AR save and clear, planner prefill (own pick wins), migration columns/checks | 190 |
| `iac/access/policy.json` | MSJ-366: access policy as code (roles, IAM permissions, role → permission map, role-gated screens); no e-mail | - |
| `iac/access/generated/apply.sql` · `drift.sql` | MSJ-366: GENERATED by `npm run access:gen`; idempotent rebuild / read-only diff of a database's IAM config | - |
| `scripts/access-policy.mjs` | MSJ-366: validates policy.json against app_role, migrations, services/iam.ts, config/features.ts; generates the SQL; `npm run access:check` in CI | 230 |
| `test/accessPolicy.test.ts` · `supabase/tests/access_policy_msj366_test.sql` | MSJ-366: policy rules + parity (vitest); drift detected and repaired by apply.sql, idempotent (SQL 5/5) | 160 |
| `docs/runbooks/access-policy.md` | MSJ-366: change, check and rebuild access; last production drift check | - |
| `data/guides.json` | The 4 travel guides (EN): /guides/<slug> pre-render + GuidePage; MSJ-446 added "How Morocco AI Tours Work"; `plan` (cities, days) feeds the planner and TouristTrip; optional `author` (MSJ-443) | 4 |
| `hooks/useDocumentMeta.ts` | Title, description, canonical, Open Graph and Twitter card (title, description, url, type, image via commonsThumb 1280) follow the screen; tags created when missing (MSJ-203); callers pass the localised strings (MSJ-482) | 43 |
| `services/pageMeta.ts` | MSJ-482: tab title + meta description in FR/ES/AR from `meta.*` dictionary keys (`localTabMeta`, `localDestinationsMeta`, `localGuidesMeta`, `localPageTitle` with brand جول in Arabic); null in English so English keeps its own strings | 36 |
| `data/page-meta.json` | MSJ-482: FR/ES home title + description, read by scripts/prerender.mjs and services/i18n.fr.ts / i18n.es.ts (one source, ≤160 chars) | 13 |
| `test/localizedTitles.test.tsx` | MSJ-482: App /fr/ /es/ /ar titles, /fr/destinations/fes, guides index, Arabic no Latin letters, EN dictionary = TAB_META, prerender reads page-meta.json | 128 |
| `test/singleSource.test.ts` | MSJ-378: constants.tsx has no riads/treks/events/food; each item is on its city in data/morocco.json with the fields the tabs use; counts and order match the old lists | 64 |
| `supabase/migrations/20261212000100_tenant_lifecycle_events.sql` | MSJ-494: tenant lifecycle on `organisations` (draft → submitted → verified → active → suspended → offboarded), `organisation_checks` (required checks per kind, expiry), append-only `domain_events` journal fed by triggers (organisation, offer, check, membership, bookings, guest requests), RPCs `submit_organisation_for_review`, `admin_set_organisation_status`, `admin_record_check`, `my_organisations`; view `reservations` (bookings + guest requests). Additive; rollback in `supabase/rollback/`. NOT applied in production | 346 |
| `supabase/tests/tenant_lifecycle_msj494_test.sql` | MSJ-494: transitions, member/outsider rights, missing and expired checks, journal order and immutability, bookings in journal and reservations, account deletion (32 checks) | 117 |
| `services/lifecycle.ts` | MSJ-495: tenant lifecycle rules mirrored from SQL (`canMove`, `requiredChecks`, `nextStep`, `missingChecks`) and loaders (`my_organisations()`, `domain_events`, `submit_organisation_for_review`) | 120 |
| `services/i18nPartner.ts` | MSJ-495: partner space strings, EN/FR/AR complete, ES first draft | 250 |
| `components/PartnerSpace.tsx` | MSJ-495: partner space (tab `partner`, roles in policy.json `partner_space`, preprod only in `config/features.ts`): status, 4-step progress, next step, documents checked, published offer count, send/take back the file, recent activity | 215 |
| `test/partnerSpace.test.tsx` | MSJ-495: lifecycle rules, strings, who opens the screen, screen states (draft, suspended, empty, error, signed out) | 140 |
| `components/OrganisationQueue.tsx` | MSJ-496: admin review queue inside the partner space: filter by status, record each required document (checked/refused, end date), allowed status moves only, reason required to suspend or close, second press to close | 190 |
| `test/organisationQueue.test.tsx` | MSJ-496: allowed admin moves, queue list and filter, document recording, database refusal shown, reason and confirmation before closing, admin-only | 120 |
| `supabase/migrations/20261212100000_partner_billing_terms.sql` | MSJ-500: partner platform fees, mixed model chosen 2026-12-12 (subscription for bazaar/restaurant, commission per confirmed booking for the others): `billing_terms` by period (one open period, amount matches model), `admin_set_billing_terms()` closes the open period, `billing_terms_current` view (free pilot when none), `billing.terms_set` in the journal. Rollback in `supabase/rollback/` | 100 |
| `supabase/tests/billing_terms_msj500_test.sql` | MSJ-500: defaults by kind, free pilot, admin-only writes, amount must fit model, 50% cap, no backdating, next period closes the open one, member/outsider reads, journal (20 checks) | 87 |
| `services/billing.ts` | MSJ-500: `defaultBillingModel` mirrored from SQL, rate/amount parsing (`percentToBps`, `parseMonthlyFee`), `loadCurrentTerms`, `setBillingTerms` | 83 |
| `components/BillingTerms.tsx` | MSJ-500: `BillingSummary` (partner card: fees in force, what comes after the pilot, planned change) and `BillingEditor` (admin queue row: model, rate or monthly amount, start date) | 123 |
| `test/billingTerms.test.tsx` | MSJ-500: defaults by kind, parsing, EN/FR/AR strings, summary states, editor sends basis points or monthly amount and shows database refusals | 111 |
| `services/offerTerms.ts` | MSJ-511/512 (Viator benchmark): cancellation policies and practical facts of a partner offer (`toOfferFacts`, `offerFactsColumns`, `cancellationText` EN/FR/ES/AR, `durationText`, `minutesFromHours`); never a default policy | 130 |
| `supabase/migrations/20261219000100_offer_terms_facts.sql` | MSJ-511/512: nullable `listings` columns cancellation_policy, duration_minutes, included, not_included, group_type, accessibility (checks only). NOT applied in production; rollback in `supabase/rollback/` | 30 |
| `test/offerTermsMsj511.test.tsx` | MSJ-511/512/514: facts parsing, no invented policy, terms kept on the request and shown on the Trip Pass, review texts, card rendering, strings in 4 languages | 125 |
| `supabase/migrations/20261219000200_booking_reminder_email.sql` | MSJ-513: booking_email_log accepts the event `reminder`. NOT applied in production; rollback in `supabase/rollback/` | 10 |
