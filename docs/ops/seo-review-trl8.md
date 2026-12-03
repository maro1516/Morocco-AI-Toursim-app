# SEO review for TRL 8 (MSJ-210) — 3 December 2026

Two layers: a static crawl of every pre-rendered page (`npm run build && npm run audit:seo`, also run in CI on every
push), and Lighthouse on 10 key production pages on a phone profile (`.github/workflows/qualify.yml`, Actions →
Qualify production → Run workflow; it also measures the branch build against `master` on the same server).

## Acceptance criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| Audit report with findings ranked by impact | Done | This file |
| Lighthouse SEO 100 on 10 key pages | **10/10 after this change** (9/10 on production: /planner was 66 because it was `noindex`) | Qualify runs 47012780009, 47014042127; /planner made indexable here |
| Accessibility ≥ 95 on 10 key pages | **PASS**: 98-100 on all 10 | Same runs |
| LCP < 2.5 s on a phone profile | **NOT MET**: production 3.2-5.9 s | See "LCP" below; fixes shipped, effect to be measured after deploy |
| No indexable page under 150 words | **PASS**: 23 indexable pages, minimum 306 words, median 443 | `npm run audit:seo` (0 errors) |
| Structured data valid | **PASS**: every JSON-LD block parses; types Organization, WebSite, TouristDestination, Article, FAQPage, BreadcrumbList, ItemList, WebApplication | `npm run audit:seo`; owner runs Google Rich Results Test (MSJ-188) |
| Fixes shipped, or tickets for owner content | Done | Below |

## Findings, by impact

| # | Impact | Finding | Status |
| --- | --- | --- | --- |
| S1 | High | LCP 3.2-5.9 s on phone (target 2.5 s). Destination pages: the largest paint is a card photo loaded lazily through the Wikimedia `Special:FilePath` redirect (2.5-3.3 s of load delay). Text pages: the largest paint waits for React (render delay 2-3.7 s); framer-motion takes ~1 s of CPU; the map library (160 KB) loaded on every page | Fixed in code: direct `upload.wikimedia.org` thumbnails with `srcset` (no redirect, no third-party cookie), first row of cards eager with high priority and no fade-in, hero title no fade on first paint, static hero in the pre-rendered home, map library loaded only when a card shows its map, preconnect to Wikimedia and Supabase. **Measure after deploy**; if LCP is still over 2.5 s, next step is server-side rendering of the first screen or replacing framer-motion on the home route (MSJ ticket filed) |
| S2 | High | /planner was `noindex` with 70 words, though it is the page that matches "Morocco trip planner" searches | Fixed: 347 words (how it works, what it does not do, FAQ), WebApplication + FAQPage data, in the sitemap; title and copy follow the AI flag |
| S3 | Medium | Best practices 75 on pages with Wikimedia photos: third-party cookies and console errors from the `Special:FilePath` redirect | Fixed by S1 (direct thumbnails) |
| S4 | Medium | 11 destination descriptions longer than 160 characters and 7 titles longer than 65 (cut in search results) | Fixed: titles pick the longest variant that fits; descriptions cut at a sentence or word |
| S5 | Medium | 30 destination pages are `noindex` until their notes are written | Owner/agent content: MSJ-154 (notes for the remaining 28 destinations) |
| S6 | Low | No hreflang: content pages exist in English only | Comes with the Arabic and French content pages (MSJ-206) |
| S7 | Low | Search Console not verified, so indexing cannot be checked | Owner: MSJ-172 |

## How to re-check
- Static: `npm run build && npm run audit:seo` (CI fails on any error).
- Production: Actions → Qualify production → Run workflow (Lighthouse only: untick "load"). The summary shows the
  production table and the branch-vs-master table.
