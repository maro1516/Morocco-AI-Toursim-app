# Don Norman Principles UX Audit Report: moroccoaitour.com (re-audit)

Skill: `.claude/skills/don-norman-principles-audit`. Date: 2026-12-05. Previous audit: `2026-12-04-norman-audit.md` (5/10).
Build audited: the full UX stack (#29 → #33 → #34 → #37 → #41 → #46 → #48 → #50) merged with master 7ea1cd2, local
preview, 390×844 and 1366×850, EN/FR/AR. Not yet in production: the owner merges the stack.
Tasks walked: (1) understand the site and start a trip, (2) find and add cities, (3) see the route, (4) request an
activity, (5) use Sahara mode in Arabic.

## Executive Summary
Strengths: no invented numbers (crawl-enforced, MSJ-305); one destination list with filters and a sticky trip bar;
"Requests" instead of a cart; labelled controls (add button, assistant, scroll arrows); one link colour and button style.
Weaknesses left: the coach mark and the assistant label crowd the first phone screen; the bazaar booking modal still
uses purchase styling; many corporate screens are English-only.

**Overall Score**: 7/10 (was 5/10)
**Critical Issues**: 0 (was 1)
**High Priority Issues**: 0 (was 4)

## Principle Evaluations

### 1. Discoverability — Good (was Fair)
- Fixed: /destinations 29.9 → 5.8 phone screens, one list (MSJ-307); scroll cues on cut-off strips (MSJ-309); desktop nav
  main links first (MSJ-309); consent bar compact (#29).
- Left: the "Getting started" coach mark covers the mood chips at first visit (Medium, MSJ-329).

### 2. Affordance — Good (was Fair)
- Fixed: "AI Local Insights" solid button and decorative stars (#29); buttons share one look (`.btn-primary` / `.btn-secondary`, MSJ-310).
- Left: none found on the walked tasks.

### 3. Signifiers — Good (was Poor)
- Fixed: "Add to trip" label (#29); assistant button says "Travel guide (offline answers)" (MSJ-309); "Requests" label with
  count (MSJ-308); one link colour (MSJ-310); arrows on scrollable strips (MSJ-309).
- Left: place categories show in English inside FR/AR pages (Low, MSJ-205).

### 4. Feedback — Good (was Fair)
- Fixed: toast names the city and the trip size (#29); sticky "Your trip: n cities" (MSJ-307); the map route updates at once
  (MSJ-311, it needed a reload); "Requests sent" says what happens next (MSJ-308); "0 of 15 stamps" hidden (MSJ-310).
- Left: none High.

### 5. Mapping — Good (was Fair)
- Fixed: the trip bar sits by the add buttons and leads to the route (MSJ-307); filters sit on the list they filter.
- Left: on a destination page the header "Requests" button is under the modal; the user must close the modal to send (Low).

### 6. Constraints — Good (unchanged)
- Requests need sign-in and 18+ confirmation; failed lines stay in the list (MSJ-308). Empty "Budget:" gone (MSJ-307).
- Left: none found.

### 7. Conceptual Models — Fair (was Poor)
- Fixed: no unverified prices (#29, crawl MSJ-305); value proposition as the first heading (#29); requests, not a cart
  (MSJ-308); no pretend AI in the planner (MSJ-327); one logo lockup (MSJ-310); "trip" everywhere, not "roadmap".
- Left: the bazaar booking modal still looks like a checkout (red, "Total Amount", "$" when verified) (Medium, MSJ-328);
  English islands on corporate and some public screens (Medium, MSJ-205 slices).

## Prioritized Issues
1. Booking modal looks like a purchase - Medium - Conceptual model — MSJ-328: tokens + request wording.
2. Coach mark covers the mood chips on phones - Medium - Discoverability — MSJ-329: show after first scroll or dock it.
3. English strings in FR/AR pages (438 left, mostly corporate) - Medium - Conceptual model — MSJ-205 slices; ratchet in place.
4. Assistant label can sit on a CTA for up to 6 s - Low - Discoverability — watch; folds on scroll.
5. Requests button hidden under the destination modal - Low - Mapping — add "View requests" in the modal's toast.

## Score comparison
| Principle | 2026-12-04 | 2026-12-05 |
|-----------|-----------|-----------|
| Discoverability | Fair | Good |
| Affordance | Fair | Good |
| Signifiers | Poor | Good |
| Feedback | Fair | Good |
| Mapping | Fair | Good |
| Constraints | Good | Good |
| Conceptual models | Poor | Fair |
| **Overall** | **5/10** | **7/10** |

## Limitations and Next Steps
Expert walk-through, not user testing; photos were blocked in the audit sandbox. Next: merge the stack, run the crawl on
production, then a 5-user hallway test of tasks 2 and 4 on phones (Arabic and French speakers included).
