# SEO backlog: 3 fixes a day

One list for the daily SEO round. Each round takes the next 3 open items from the top, ships them in one PR into
`preprod`, moves them to "Done" with the PR number, and re-ranks what is left if the audit shows something new.

How to re-check: `npm run build && npm run audit:seo` (CI runs it on every push; 0 errors required), the deploy log of
`deploy-prod.yml` (the audit runs on the live build), and Actions → Qualify production for Lighthouse on a phone.
Earlier review: `docs/ops/seo-review-trl8.md` (MSJ-210).

Impact: **High** = many URLs or the main page affected in search results; **Medium** = one important page or a signal
search engines use; **Low** = polish, or depends on someone else first.

## Open, ranked by impact

Round 2 (11 Dec 2026, evening): new audit after PR #154. Static audit on preprod: 0 errors, 0 warnings. Lighthouse on
production (Qualify production, run 48899063059, phone, simulated slow 4G) shows the page speed items below.

| ID | Impact | Finding | Fix | Who |
| --- | --- | --- | --- | --- |
| SEO-04a | High | City pages are slow on a phone: LCP 7.7-8.9 s simulated (1.5-1.9 s observed) on /destinations/marrakech, /merzouga and /chefchaouen, performance 56-61. The home is fixed (2.0 s simulated, score 96). The LCP element is a destination card photo that the app draws over the page (`loading="lazy"`), with about 6 s of render delay: the app's JavaScript, not the photo. | Draw the city screen from the pre-rendered page without waiting for the whole app (or lighten that route's bundle), and load the first photo eagerly with `fetchpriority="high"`. Measure with Qualify production after each change. | agent (own task: performance work, needs a build and a browser) |
| SEO-04b | High | Layout shift (CLS) 0.47 on /guides, /guides/sahara-desert-trip, /planner, /sahara and /faq, 0.14-0.24 on city pages (Google's limit is 0.1). When the app mounts, its header and layout replace the pre-rendered page and everything moves. The home stays at 0.002 because its pre-rendered hero matches the app. | Give the pre-rendered pages the same header height and top spacing as the app (as the home does), or mount the app into the same layout. | agent (same task as SEO-04a) |
| SEO-08 | Medium | Only the home exists in French and Spanish (hreflang on 3 pages); no Arabic version at all. Destination and guide pages are English only. | Pre-render translated destination and guide pages with reciprocal hreflang once native-checked text exists (MSJ-206, MSJ-207), then widen `LOCAL_PAGES` in `scripts/prerender.mjs` (and `canonicalPathFor` follows it, SEO-06). | owner text + agent |
| SEO-09 | Medium | Search Console is not verified, so indexing, duplicates and Core Web Vitals from real users cannot be checked. | Verify the domain and submit the sitemap (MSJ-172). | owner |
| SEO-10 | Low | No `og:locale` (and `og:locale:alternate` on the home set). The "article" type on guides is in open PR #160 (MSJ-203). | Once #160 is merged, add `og:locale` in `page()` of `scripts/prerender.mjs` (en_US, fr_FR, es_ES). Not done now, to avoid a conflict with #160. | agent, after #160 |
| SEO-11 | Low | The share image has no width or height. The `og:image:alt` is in open PR #160. | Once #160 is merged, add `og:image:width` and `og:image:height` in `page()` (the Commons thumbnail is 1280 wide). | agent, after #160 |
| SEO-12 | Low | The Organization in JSON-LD has no `sameAs` (official social profiles). PR #160 adds `sameAs` as soon as `data/social.json` lists accounts. | List the official profiles in `data/social.json` (after #160). | owner |
| SEO-14 | Low | Found in round 2: `vercel.json` copies Firebase's rewrite sources as they are (`/fr/**`, `/es/**`). Vercel reads sources with its own path syntax, so these two may not match on Vercel and French or Spanish app screens could 404 after the cut-over. To check on a Vercel preview. | Before the DNS cut-over (MSJ-451), open `/fr/destinations` on a Vercel preview; if it fails, map `/fr/**` to `/fr/:path*` in `scripts/vercel-config.mjs`. | agent (MSJ-451 owner) |

## Done

| ID | Date | Impact | Finding | Fix | PR |
| --- | --- | --- | --- | --- | --- |
| SEO-01 | 2026-12-11 | High | The pre-rendered `/fr/` and `/es/` home pages linked (nav, footer, 12 destination cards, buttons) to 19 `/fr/...` or `/es/...` URLs each (38 in all). None is pre-rendered, so a crawler got the English home HTML (`lang="en"`, canonical `/`) at each one: 38 copies of the home page. The SEO audit treated those links as valid. | Links go to the localised URL only when that page is pre-rendered (`LOCAL_PAGES`, today the home); otherwise to the English page. The audit now flags any link to a page that is not in the build, `/fr/` and `/es/` included. | #154 |
| SEO-02 | 2026-12-11 | Medium | Home title was 69 characters ("…Riads and the Sahara \| Morocco AI Tour"), cut in search results; the only audit warning on production. | "Morocco Trip Planner: Medinas, Riads and Sahara \| Morocco AI Tour" (65). A test keeps it at 65 or less. | #154 |
| SEO-03 | 2026-12-11 | Medium | All 54 sitemap URLs carried the same `lastmod` (2026-12-10), because `scripts/prerender.mjs` counted as a source of every page. Search engines ignore a `lastmod` that is always the same. | The script counts only for pages whose copy is written in it (`COPY_IN_SCRIPT`); destination, guide, legal and FAQ pages follow their data files. | #154 |
| SEO-05 | 2026-12-11 | Medium | `/map` and `/experiences` were not pre-rendered: a crawler got the home page's title, description and canonical (`/`) at both, and neither was in the sitemap. | Both pre-rendered with their own title, description, H1, breadcrumb and 150+ words, written only from what the screens do; in the sitemap (56 URLs). | round 2 PR |
| SEO-06 | 2026-12-11 | Medium | On `/fr/...` and `/es/...` app screens the app set the canonical to the prefixed URL, while the HTML served there says `/`. | `canonicalPathFor` in `services/route.ts`: the home keeps `/fr/` and `/es/`, other screens point to the English page; in-app links keep the language. Test: `test/canonicalPath.test.ts`. | round 2 PR |
| SEO-07 | 2026-12-11 | Medium | `/profile`, `/my-bookings`, `/partner/review`, `/trip-planner` and `/tour-builder` answered with the home page and status 200. | `X-Robots-Tag: noindex` on the three private routes; 301 from `/trip-planner` to `/planner` and from `/tour-builder` to `/planner?mode=builder` (keeps the builder mode). Same on Vercel (generated config now carries redirects). | round 2 PR |
| SEO-13 | 2026-12-11 | Low | Trailing slash: on production `/destinations/` serves the destinations page with the canonical `/destinations`, so no duplicate. But the Vercel config redirected every slash form, which would have sent `/fr/` and `/es/` (their canonical) to `/fr` and `/es`. | Vercel config no longer forces a trailing-slash rule, as on Firebase. | round 2 PR |
