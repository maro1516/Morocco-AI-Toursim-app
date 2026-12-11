# SEO backlog: 3 fixes a day

One list for the daily SEO round. Each round takes the next 3 open items from the top, ships them in one PR into
`preprod`, moves them to "Done" with the PR number, and re-ranks what is left if the audit shows something new.

How to re-check: `npm run build && npm run audit:seo` (CI runs it on every push; 0 errors required), the deploy log of
`deploy-prod.yml` (the audit runs on the live build), and Actions → Qualify production for Lighthouse on a phone.
Earlier review: `docs/ops/seo-review-trl8.md` (MSJ-210).

Impact: **High** = many URLs or the main page affected in search results; **Medium** = one important page or a signal
search engines use; **Low** = polish, or depends on someone else first.

## Open, ranked by impact

| ID | Impact | Finding | Fix | Who |
| --- | --- | --- | --- | --- |
| SEO-04 | High | Phone LCP was 3.2-5.9 s on 3 Dec 2026 (target 2.5 s). The fixes of MSJ-210 have not been measured since. | Run Qualify production (Lighthouse only). If still over 2.5 s: server-render the first screen or drop framer-motion from the home route. | agent (needs a Qualify run) |
| SEO-05 | Medium | `/map` and `/experiences` are public screens but are not pre-rendered: before JavaScript runs they return the home page's title, description and canonical (`/`), and they are not in the sitemap. | Pre-render both with their own head, H1, 150+ words and breadcrumb; add them to the sitemap. | agent |
| SEO-06 | Medium | On `/fr/...` and `/es/...` app screens, `hooks/useDocumentMeta.ts` sets the canonical to the prefixed URL, while the raw HTML says `/`. Two canonicals for one URL. | Until MSJ-206 pre-renders the translated pages, make the runtime canonical of a prefixed screen point to the English page (keep `/fr/` and `/es/` for the home). | agent |
| SEO-07 | Medium | `/profile`, `/my-bookings`, `/partner/review`, `/trip-planner` and `/tour-builder` return the home page HTML with status 200 and the home canonical. | `X-Robots-Tag: noindex` header for the private routes; 301 from `/trip-planner` and `/tour-builder` to `/planner` (firebase.json, then `node scripts/vercel-config.mjs`). | agent |
| SEO-08 | Medium | Only the home exists in French and Spanish (hreflang on 3 pages); no Arabic version at all. Destination and guide pages are English only. | Pre-render translated destination and guide pages with reciprocal hreflang once native-checked text exists (MSJ-206, MSJ-207), then widen `LOCAL_PAGES` in `scripts/prerender.mjs`. | owner text + agent |
| SEO-09 | Medium | Search Console is not verified, so indexing, duplicates and Core Web Vitals from real users cannot be checked. | Verify the domain and submit the sitemap (MSJ-172). | owner |
| SEO-10 | Low | No `og:locale` (and `og:locale:alternate` on the home set); guide pages say `og:type` "website" instead of "article". | Set both in `page()` of `scripts/prerender.mjs`. | agent |
| SEO-11 | Low | The share image has no `og:image:alt`, width or height. | Add them in `page()`; widths are known from the Commons thumbnail size. | agent |
| SEO-12 | Low | The Organization in JSON-LD has no `sameAs` (official social profiles). | Add once the owner lists the official profiles. | owner |
| SEO-13 | Low | Trailing-slash handling not checked on the live site (`/destinations/` vs `/destinations`, `/fr` vs `/fr/`). | Fetch both forms on production; if both answer 200, set a redirect so one form wins. | agent |

## Done

| ID | Date | Impact | Finding | Fix | PR |
| --- | --- | --- | --- | --- | --- |
| SEO-01 | 2026-12-11 | High | The pre-rendered `/fr/` and `/es/` home pages linked (nav, footer, 12 destination cards, buttons) to 19 `/fr/...` or `/es/...` URLs each (38 in all). None is pre-rendered, so a crawler got the English home HTML (`lang="en"`, canonical `/`) at each one: 38 copies of the home page. The SEO audit treated those links as valid. | Links go to the localised URL only when that page is pre-rendered (`LOCAL_PAGES`, today the home); otherwise to the English page. The audit now flags any link to a page that is not in the build, `/fr/` and `/es/` included. | see PR |
| SEO-02 | 2026-12-11 | Medium | Home title was 69 characters ("…Riads and the Sahara \| Morocco AI Tour"), cut in search results; the only audit warning on production. | "Morocco Trip Planner: Medinas, Riads and Sahara \| Morocco AI Tour" (65). A test keeps it at 65 or less. | see PR |
| SEO-03 | 2026-12-11 | Medium | All 54 sitemap URLs carried the same `lastmod` (2026-12-10), because `scripts/prerender.mjs` counted as a source of every page. Search engines ignore a `lastmod` that is always the same. | The script counts only for pages whose copy is written in it (`COPY_IN_SCRIPT`); destination, guide, legal and FAQ pages follow their data files. | see PR |
