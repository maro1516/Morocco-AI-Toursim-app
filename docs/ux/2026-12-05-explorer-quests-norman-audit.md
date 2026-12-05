# Norman audit: Explorer quests (MSJ-356, epic MSJ-354)

Screens: profile, card "Quests" between the rank and the passport. Shots: `docs/ux/shots/MSJ-356/` (phone 390x844 and desktop 1366x850; EN, FR, AR; stages none, some, all, error).
Preview: `scripts/preview/quests.html?stage=none|some|most|all|error|loading&lang=fr`.

**Score: 8.5 / 10.** Nothing below Medium. One Low item left (see recommendations).

## The four questions
1. What can I do here? Each unfinished quest has one full-width button naming the destination ("Explore Meknès", "Open Sahara Mode").
2. Is it labelled? Quest name (serif title), one plain line saying what counts, progress text "2 of 4" beside a bar.
3. What tells me it worked? Bar and count move, the step chip gets a check, the card turns ivoire with "Quest complete" and the button disappears. The header says "1 of 5 quests complete".
4. Is the effect next to the control? The button sits under the bar it advances; the destination it opens is named on the button.

## Principles
- Discoverability: Good. All five quests are visible at once, including the ones not started; no hidden list.
- Affordance: Good. Real links styled as 44 px buttons; completed cards have no button, so nothing pretends to be pressable.
- Signifiers: Good. Check/circle on each imperial city plus a screen-reader word (saved / not yet saved); completion never colour alone.
- Feedback: Good. Bar width transition is motion-safe only; loading ("Reading your quests...") and error (account read failed, counts this device only) are polite status regions.
- Mapping: Good. Name, line, bar, button read top to bottom; in RTL the bar fills from the right and the layout mirrors (screenshots `phone-some-ar`).
- Constraints: Excellent. Progress is a pure function of saved places and the Sahara pack (tested); duplicates and unknown ids never count; "Atlantic Coast" caps at 1 of 1; progress cannot go down.
- Conceptual model: Good. "Save" is the same verb as the rank hints and the passport; quests are named for places, not points.

## Accessibility
- Bar is `role="progressbar"` with `aria-valuenow/max` and a full-sentence label ("Imperial Cities: 2 of 4"); emoji are `aria-hidden`.
- axe clean in EN, FR, AR (component tests). Links measured >= 44 px high at 390 and 1366 (0 smaller). No horizontal scroll at 390.
- Contrast: white on cedar button, bar `#7D5E17` on `#E7E1D2` (>= 3:1, graphical), text slate-600/700 on white.
- Focus: visible 2 px gold-deep outline on the buttons. Reduced motion: no transition.

## Fixed in this run
- MSJ-355 Low item: the rank ladder is now a 2-column grid on phones (was 3 ragged rows); the last pill spans both columns. Inline wrap kept from `sm` up.
- FR summary avoided a wrong plural ("1 quêtes"): worded "Quêtes accomplies : 1 sur 5".

## Recommendations
1. Low: city names inside the imperial chips and button labels come from the data file and are Latin in Arabic (mixed direction on the button). Needs translated place names in the data (MSJ-207).
2. Low: a completed card in a row with a taller neighbour shows a gap above "Quest complete" on desktop; acceptable, could top-align.
3. MSJ-358: celebrate a quest completing (animate the bar/stamp, respect reduced motion).
4. MSJ-207: native read of the FR/AR quest copy.
