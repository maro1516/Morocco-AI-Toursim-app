# Visual design review: 2026-12-05 (MSJ-310)

Skill: `.claude/skills/ui-design-review` (10 dimensions, 0–10 each). Screens: home, /destinations, a destination
page (Marrakech), /planner, /sahara, the Requests panel (booking request), at 390×844 and 1366×850.
Build: the MSJ-309 branch (stack #29 → #46) merged with master 7ea1cd2. Screenshots: `docs/ux/shots/MSJ-310/`.
Photos are blank in the screenshots because the review sandbox blocks Wikimedia, so imagery is scored from the code.

Brand kept: cedar `#0F4C3A`, gold `#8C6A1C` / gold-deep `#7D5E17`, cream `#F6F3ED`, Playfair Display headings,
Open Sans body. No palette or font from `ui-ux-pro-max` adopted.

## First impression (7/10)
Warm, calm and recognisably Moroccan: cream zellige background, serif headlines, gold actions. What let it down
was craft, not direction: three link colours, four button styles on the same screens, two logos, and a planner
button that pretended to run AI.

## Scores

| # | Dimension | Before | After | Notes |
|---|-----------|-------:|------:|-------|
| 1 | Visual hierarchy | 7 | 7 | One clear primary action per screen; the first phone screen of home is crowded by the coach mark (MSJ-329). |
| 2 | Typography | 6 | 7 | Two families plus a script font in the footer logo. Script removed; hero buttons no longer all-caps tracked. |
| 3 | Colour | 6 | 7 | Purple "Smart Auto-fill" and red "Explore Menus" removed from public screens. Red still in BookingModal (MSJ-328). |
| 4 | Spacing & white space | 7 | 7 | Consistent card padding; destinations cards now compact on phones (MSJ-307). |
| 5 | Visual consistency | 5 | 7 | One link colour, one primary and one secondary button, one logo lockup (tokens below). |
| 6 | Imagery & graphics | 6 | 6 | Real Wikimedia photos with credits; icon set consistent (lucide). Not checked visually here. |
| 7 | Layout & grid | 7 | 7 | 12-column max-w-7xl; planner desktop leaves a wide empty band (Low). |
| 8 | Component design | 6 | 7 | Buttons had 4 radii/heights; now `.btn-primary` / `.btn-secondary` (48 px, full radius). |
| 9 | Branding & personality | 7 | 8 | Same lockup in header and footer; brand colours carry every action. |
| 10 | Modern standards | 7 | 7 | Focus rings, 44 px targets, RTL; floating label hides some content on first view for up to 6 s (Low). |
| | **Overall** | **6.4 (D+)** | **7.0 (B)** | |

## Findings

| Severity | Finding | Where | Action |
|----------|---------|-------|--------|
| High | Planner faked an AI profile analysis ("Analyzing Profile..." 0.8 s) while AI is off | /planner | Fixed here, MSJ-327 |
| Medium | Three link colours for one role (gold, red "Explore Menus", purple "Smart Auto-fill") | home, planner | Fixed: `.link`, `.btn-secondary` |
| Medium | Two logo lockups (serif header, script footer) | header, footer | Fixed: `components/atoms/Logo.tsx` |
| Medium | All-caps tracked hero buttons next to sentence-case buttons | home | Fixed: `.btn-primary` / `.btn-secondary` |
| Medium | Booking modal off-palette (red bar and button, "$" total, "Total Amount") | bazaar booking | MSJ-328 |
| Medium | Coach mark covers the hero dots and mood chips on phones | home | MSJ-329 |
| Low | "0 of 15 stamps" reads like a failure | planner | Fixed: hidden until the first stamp |
| Low | Empty "Budget:" label on 30 of 40 destinations | destinations | Fixed in MSJ-307 |
| Low | Sahara mode says "roadmap", the rest says "trip" | /sahara | Fixed (EN); Sahara strings still English-only → MSJ-205 |
| Low | Assistant label can sit over a CTA for up to 6 s on first view | all | Watch; folds on scroll (MSJ-309) |
| Low | "AI curated food tours" while AI is off | home | Fixed: "Food walks, cooking classes and markets…" |

## Next
MSJ-328 (booking modal tokens), MSJ-329 (coach mark), MSJ-205 (hard-coded strings, incl. Sahara mode and place
categories). Re-run this review after those three.
