# SEO backlog: 3 fixes a day

One list for the daily SEO round. Each round takes the next 3 open items from the top, ships them in one PR into
`preprod`, moves them to "Done" with the PR number, and re-ranks what is left if the audit shows something new.

How to re-check: `npm run build && npm run audit:seo` (CI runs it on every push; 0 errors required), the deploy log of
`deploy-prod.yml` (the audit runs on the live build), and Actions → Qualify production for Lighthouse on a phone.
Earlier review: `docs/ops/seo-review-trl8.md` (MSJ-210).

Impact: **High** = many URLs or the main page affected in search results; **Medium** = one important page or a signal
search engines use; **Low** = polish, or depends on someone else first.

## Open, ranked by impact

Round 3 (19 Dec 2026): static audit on preprod 0 errors, 0 warnings (57 pages). Lighthouse on production (Qualify production,
run 50533192965): city pages now load in 2.4-3.0 s simulated (performance 90-93, was 56-61); layout shift is still 0.47-0.50
on /guides, /planner, /sahara and /faq (the Lighthouse command failed on /guides/sahara-desert-trip, so that page has no figure this time).

Round 2 (11 Dec 2026, evening): new audit after PR #154. Static audit on preprod: 0 errors, 0 warnings. Lighthouse on
production (Qualify production, run 48899063059, phone, simulated slow 4G) shows the page speed items below.

| ID | Impact | Finding | Fix | Who |
| --- | --- | --- | --- | --- |
| SEO-04b | High | Layout shift (CLS) 0.47-0.50 on /guides, /planner, /sahara and /faq (Google's limit is 0.1). Likely cause: while a screen's code loads, the app shows a short "Loading…" block, so the footer sits in view and jumps down when the screen appears. | Round 3 PR: the main area fills the screen (`min-h-screen`), so the footer stays below the fold. Lighthouse now prints the elements that move ("Layout shifts" in its log), to confirm on the next run after the production deploy. | agent (confirm after deploy) |
| SEO-04a | Medium | City pages on a phone: LCP 2.4-3.0 s simulated (0.3-0.45 s observed), performance 90-93 on 19 Dec, down from 7.7-8.9 s on 11 Dec after the city-page work merged since. Chefchaouen (3.0 s) is just over the 2.5 s target; Merzouga still shifts by 0.138. | Re-measure after the next production deploy; if Chefchaouen stays over 2.5 s, look at its hero photo weight. | agent |
| SEO-08 | Medium | Only the home exists in French and Spanish (hreflang on 3 pages); no Arabic version at all. Destination and guide pages are English only. | Pre-render translated destination and guide pages with reciprocal hreflang once native-checked text exists (MSJ-206, MSJ-207), then widen `LOCAL_PAGES` in `scripts/prerender.mjs` (and `canonicalPathFor` follows it, SEO-06). | owner text + agent |
| SEO-09 | Medium | Search Console is not verified, so indexing, duplicates and Core Web Vitals from real users cannot be checked. | Verify the domain and submit the sitemap (MSJ-172). | owner |
| SEO-11 | Low | The share image has no width or height. | Round 3 PR: `og:image:width` and `og:image:height` are written from the original's size, which `npm run photo-credits` now records. That script needs access to Wikimedia Commons and has never been run (`data/photo-credits.json` is empty), so the tags appear only once someone runs it. The same run fills the photo authors on /credits. | owner or a workflow (run `npm run photo-credits`) |
| SEO-12 | Low | The Organization in JSON-LD has no `sameAs` (official social profiles). PR #160 (merged) adds `sameAs` as soon as `data/social.json` lists accounts. | List the official profiles in `data/social.json` . | owner |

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
| SEO-10 | 2026-12-19 | Low | No `og:locale` on any page. | `og:locale` from the page language (en_US, fr_FR, es_ES), and `og:locale:alternate` for the other languages of the home set. | round 3 PR |
| SEO-14 | 2026-12-19 | Low | `vercel.json` copied Firebase's `/fr/**` rewrites, which Vercel may not read. | Dropped: the site stays on Firebase Hosting (owner decision, 12 Dec 2026), so the Vercel config is not used in production. Check it again only if hosting moves. | none |
