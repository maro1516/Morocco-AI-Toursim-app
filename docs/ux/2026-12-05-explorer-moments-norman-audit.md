# Don Norman audit: Unlock moments (MSJ-358, epic MSJ-354)

Date: 2026-12-05. Branch `feat/explorer-moments` (stacked on `feat/explorer-card`). Screens: dev preview `scripts/preview/moments.html`,
Playwright at 390×844 and 1366×850, EN/FR/AR. Shots: `docs/ux/shots/MSJ-358/` (`phone-*.png`, `desktop-*.png`).
Automated: no page errors, no horizontal overflow, no button or link under 44×44 px in any of the 6 shots; axe clean on the components
in EN/FR/AR (test/explorerMoments.test.tsx; the only findings on the bare preview page are "no main" and "no h1", which the profile page provides).
With the OS setting reduced motion, `.moment-banner`, `.moment-badge` and `.stamp-press` compute to `animation-name: none` and the status text stays.

The four questions
1. What can I do here? Share my new rank (button in the banner), close the banner, turn the chime on or off.
2. Is it labelled? "New rank", "You're now Medina Wanderer!", "Share my card", "Dismiss" (X, labelled). The sound control reads "Celebration chime" with an On/Off word and a speaker icon, plus aria-pressed.
3. What tells me it worked? Rank-up: banner with the badge pressed onto the page, text announced through a live region. Quest: a "Well done" note on the card plus an announcement. Chime toggle: the tap itself plays a sample and the state word and colour change.
4. Is the effect next to the control? "Share my card" scrolls to the share card and moves focus there; the chime toggle sits in the rank card header next to the rank it celebrates.

## Principles
- Discoverability: Good. The banner appears at the top of the profile exactly when the rank changes; the toggle is always visible in the rank card (not hidden in settings).
- Signifiers: Good. Filled green when the chime is on, outlined when off, plus the word On/Off (not colour alone). Primary gold button for the one next step.
- Feedback: Good. Press animation (scale, tilt, ink ring) for stamps and badge; chime only when the person turned it on; text for everyone. Reduced motion removes all movement and keeps the text.
- Mapping: Good. Banner above the rank card it describes; quest note inside the card of the quest; RTL mirrors the layout (close button on the start side, text aligned to the start).
- Constraints: Good. Shown once per rank and per quest (seen state on this device); nothing fires while data is loading or failed, nor on the first visit with existing progress (recorded silently), nor when the data hiccups lower (never goes down). Sound muted by default and never before a user gesture.
- Conceptual model: Good. Celebrations come from the visitor's own saves only; no leaderboard, no invented numbers.
- Errors and recovery: Good. Share button now stays enabled when the card image failed and retries it (fixes the Low from MSJ-357).

## Findings
| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | Medium | Banner text sat off-centre on phone (end padding reserved for the close button on a centred layout) | Fixed: padding only from the sm breakpoint |
| 2 | Low | MSJ-357: Share button was disabled in the error state | Fixed: enabled, click retries |
| 3 | Low | A chime due on page load plays only after the first tap or key (browser rule); a person who left sound on hears nothing until then | Accepted: the text announcement is there; documented in services/chime.ts |
| 4 | Low | The seen state is per device, so a second device shows the banner once again | Accepted: no account storage by design (nothing uploaded) |
| 5 | Low | FR/AR strings need a native read (MSJ-207) | Open, tracked |
No Medium or above left open.

**Score: 9/10**
