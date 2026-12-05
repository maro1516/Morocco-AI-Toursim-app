# Don Norman Principles UX Audit Report: moroccoaitour.com

Date: 2026-12-04 · Method: skill `.claude/skills/don-norman-principles-audit` · Evidence: local build of `preprod` (be05569) and `master`, Playwright screenshots at 390×844 (phone) and 1366×850 (desktop), plus source reading. Photos did not load in the audit sandbox (Wikimedia blocked), so photo quality is not judged.

Key tasks used: (1) understand what the site does, (2) plan a trip in one tap, (3) pick cities and see the route, (4) learn about one city, (5) book or ask about an activity.

## Executive Summary
Strengths: the one-tap planner (good defaults: 7 days, balanced budget), the split between ready-made trips and "Customise every detail", honest consent text, accessible labels on most icon buttons.
Weaknesses: prices shown that nobody verified, a first screen that does not say what the product is, a consent banner that hides the main action on phones, icon-only controls with no visible meaning, and pages so long that features are hard to find.

**Overall Score**: 5/10
**Critical Issues**: 1
**High Priority Issues**: 4

## Principle Evaluations

### 1. Discoverability
**Compliance**: Fair
**Violations**:
- Phone: the consent banner covers the mood chips and "Build my trip now" on the home page and the planner (High).
- Destinations is about 30 phone screens long (25,231 px): a list of 40 city buttons, then 40 cards with the same cities (Medium).
- The sub-navigation strip (Overview, City Guides, Riads…) is cut off on phones with no sign that it scrolls (Medium).
- Desktop nav starts with a "…" overflow menu before the main links (Low).
**Recommendations**: compact consent bar that leaves the main action visible; one city list (cards with a filter); fade or arrow on scrollable strips.

### 2. Affordance
**Compliance**: Fair
**Violations**:
- "AI Local Insights" is a faint outlined button on a photo: it looks disabled (Medium).
- Riad feature tiles ("Intricate Architecture"…) carry green ticks and look like checkboxes (Low).
**Recommendations**: solid button with readable contrast; decorative markers that do not look selectable.

### 3. Signifiers
**Compliance**: Poor
**Violations**:
- The "+" on destination cards has no visible label; only screen readers learn it adds the city to a trip (High).
- The floating assistant button is a sparkle icon with no text (Medium).
- Link colours differ for the same role: gold, red ("Explore Menus"), purple ("Smart Auto-fill") (Low).
**Recommendations**: visible "Add to trip" / "In your trip" label; label the assistant button; one link colour.

### 4. Feedback
**Compliance**: Fair
**Violations**:
- Adding a city changes only the icon on that card; the route ("Your trip route") is far above, out of view (High, with mapping).
- A new visitor sees "My Morocco passport: 0 of 15 stamps" before doing anything (Low).
**Recommendations**: confirmation message naming the city and how many cities the trip now has; hide the passport line until the first stamp.

### 5. Mapping
**Compliance**: Fair
**Violations**:
- The trip route sits above the grid while the add buttons are on each card below it (Medium).
**Recommendations**: keep the route summary next to the cards (sticky pill), or confirm in place.

### 6. Constraints
**Compliance**: Good
**Evidence**: booking is a request with no payment; 18+ confirmation; the planner offers presets instead of free text first.
**Violations**: the Meknès card shows an empty "Budget:" value (Low).

### 7. Conceptual Models
**Compliance**: Poor
**Violations**:
- **Prices nobody verified are displayed** ("from $220" balloon flight, "from $65" food tour, place and bazaar prices, booking totals). They come from seed data. The project rule is "never show invented prices": a visitor will take them as quotes (Catastrophic).
- The biggest text on the first screen is the slide name ("Sahara Gold"), not what the product does; the real heading is a small eyebrow line (High).
- A cart icon suggests checkout, while bookings are requests until payments exist (Medium).
- Header and footer use two different logo fonts (Low).
**Recommendations**: show "Price on request" until a partner confirms a price; make the heading the value proposition; rename the cart to "Requests" or show its meaning.

## Prioritized Issues
1. Unverified prices shown as real - Catastrophic - Conceptual model
   - **Impact**: visitors take seed numbers as quotes; breaks the project data rule.
   - **Recommendation**: one helper decides what a price shows; "Price on request" until verified.
2. First screen does not say what the site does - High - Conceptual model
   - **Recommendation**: large heading "Plan your trip to Morocco", slide name as a caption, one value line.
3. Consent banner hides the main action on phones - High - Discoverability
   - **Recommendation**: compact bar, short text with a link, both choices on one row.
4. Unlabelled "+" on destination cards - High - Signifiers
   - **Recommendation**: visible "Add to trip" / "In your trip" label.
5. No feedback after adding a city - High - Feedback / Mapping
   - **Recommendation**: confirmation naming the city and the trip size.
6. "AI Local Insights" looks disabled - Medium - Affordance
7. Destinations page length and duplicate city list - Medium - Discoverability
8. Sub-navigation strip cut off without a scroll cue - Medium - Discoverability
9. Cart icon implies payment - Medium - Conceptual model
10. Assistant button without a label - Medium - Signifiers
11. Ticks that look like checkboxes, mixed link colours, two logo fonts, empty budget, "0 of 15 stamps" - Low

## Redesign Suggestions
Quick wins (done in branch `feat/ux-norman-audit`): items 1 to 6 and the checkbox-like ticks.
Longer changes: one city list with filters on Destinations; a sticky "Your trip (n)" pill; rename the basket to "Requests"; one link colour token; one logo lockup; scroll cue on chip strips.

## Limitations and Next Steps
This is an expert simulation on a local build, not a test with real users. Validate with 5 travellers on phones (task: "plan a 5-day trip and add Chefchaouen"), check the consent and hero changes in analytics after release, and re-run this audit after the destination page is shortened.
