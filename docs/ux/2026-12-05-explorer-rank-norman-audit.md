# Don Norman Principles UX Audit: Explorer rank (MSJ-355, epic MSJ-354)

Skill: `.claude/skills/don-norman-principles-audit`, with `ui-ux-pro-max` rule checks (accessibility, motion, touch)
and the `ui-design-review` lens on tokens. Date: 2026-12-05. Branch `feat/explorer-rank`.
Screens: the dev-only preview `scripts/preview/explorer.html?stage=<none|medina|atlas|sahara|caravan|error>&lang=<en|fr|ar>`,
Playwright at 390x844 and 1366x850. Screenshots: `docs/ux/shots/2026-12-05-explorer-rank/`.
Automated: no page errors, no horizontal overflow, every ladder item >= 44 px, axe clean (component test, start and ranked states).

Tasks walked: (1) a new visitor opens the profile and learns what to do first, (2) a visitor with two regions reads
where they stand and what is next, (3) an Arabic reader reads the ring direction, (4) a signed-in visitor whose saved
trips failed to load, (5) a screen reader user reads the progress.

## Executive Summary
Strengths: one card at the top of the profile that answers "what is my rank, what is next, what do I do" in the order
a person asks it; the ring, the sentence and the ladder say the same thing three ways; nothing is invented (rank comes only
from the visitor's own stamps, no leaderboard); a failed account read is told, not hidden.
Weaknesses left: the badge petals (one per rank earned) are a quiet signifier, the ladder is what explains them;
the ladder pills wrap raggedly on a 390 px phone (Low).

**Overall Score (Explorer rank)**: 8.5/10  
**Critical Issues**: 0 · **High Priority Issues**: 0 (0 found during the audit; one earlier design choice noted under Mapping)

## Principle Evaluations

### 1. Discoverability: Good
- At zero progress the card shows "Your explorer journey starts here" with the one action (make a plan or save a place)
  instead of an empty or "0%" rank. Ranked visitors see all five ranks in "All ranks", so the whole path is visible.

### 2. Affordance: Good
- The card is informational and has no controls, so nothing pretends to be pressable. Ladder pills are not buttons and carry
  no hover state. The ring is a plain progress bar, not a dial.

### 3. Signifiers: Good
- Reached ranks show a check, locked ones a lock, the next one a dashed outline, the current one is filled cedar.
  State is never colour alone: each pill carries a check/lock icon and a screen-reader word (Reached, Your rank, Next, Locked).
- Missing requirements are named in plain words ("Save a mountain place such as Imlil or Ifrane"), not "4/5".

### 4. Feedback: Good
- The ring fills with a short transition when a stamp is earned (motion-safe only; with reduced motion it jumps).
- Loading ("Reading your stamps..."), error ("Trips saved to your account could not be loaded, so this rank counts only this device")
  and the top rank ("Every region of Morocco is in your passport") each have their own wording, in a polite status region.
- Left: the unlock celebration itself belongs to MSJ-358.

### 5. Mapping: Good
- The "N stamps to X" line sits directly under the rank name and beside the ring that shows the same fraction.
- Design choice: the hint list appears only once a rank exists; before that the start prompt is the single instruction.
- RTL: the ring fills counter-clockwise (screenshot `phone-sahara-ar`), text and ladder mirror, the list indent uses logical padding.

### 6. Constraints: Excellent
- Progress is clamped 0..1; a Caravan rank cannot be awarded while the region list is still loading; duplicates do not count twice;
  rank is a pure function of real data (unit-tested), so the UI cannot show a rank the data does not support.

### 7. Conceptual model: Good
- "Stamps" is the same word as the passport grid right below, so the rank reads as a layer over the passport, not a second system.
- A rank is named for a place type (medina, Atlas, Sahara, caravan), which matches what earns it.

## Accessibility and brand
- Ring is `role="progressbar"` with `aria-valuenow` and a full-sentence `aria-valuetext` ("Progress to Atlas Climber: 40%"); the SVGs are `aria-hidden`.
- Contrast: arc `#7D5E17` on `#E7E1D2` track and white (>= 3:1, graphical), gold-deep text on white 6:1, white on cedar for the current pill.
- Brand tokens only: cedar, gold, gold-deep, ivoire; Playfair for the rank title; sentence case.

## Recommendations
1. Low: stack the ladder as a list on phones, or shorten the pills, so it does not wrap in 3 rows.
2. MSJ-358: animate the badge when a rank is earned (respect `prefers-reduced-motion`).
3. MSJ-207: native read of the FR/AR rank names.
