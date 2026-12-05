# Don Norman audit: Shareable explorer card (MSJ-357, epic MSJ-354)

Date: 2026-12-05. Branch `feat/explorer-card` (stacked on `feat/explorer-quests`). Screens: dev preview `scripts/preview/card.html`,
Playwright at 390×844 and 1366×850, EN/FR/AR. Shots and the generated PNGs: `docs/ux/shots/MSJ-357/`
(`card-en.png`, `card-ar.png` are the real 1080×1920 images; `phone-error-en.png` is the canvas-failed state).
Automated: no page errors, no horizontal overflow, no tap target under 44 px (buttons, links, label), axe clean in EN/FR/AR (test/explorerShare.test.tsx).

The four questions
1. What can I do here? Share my rank as an image. The card is titled "Share your rank" and shows the exact image first.
2. Is it labelled? Yes: visible "Show my name" checkbox with a hint ("Off by default. Your email is never shown."), "Share image" button with icon, preview has an alt text with rank, stamps and quests.
3. What tells me it worked? A live status line under the button: "Shared.", "Image saved to this device. Open it from your gallery..." (download fallback, says where to go next), "Sharing cancelled. Your image is still here." Failure shows an alert with "Try again".
4. Is the effect next to the control? Yes. Ticking the name redraws the preview directly above the checkbox, the result line sits under the button.

## Principles
- Discoverability: Good. Hidden until a rank exists (nothing to share before), so no dead control.
- Affordance and signifiers: Good. 48 px primary button, 44 px checkbox row, focus ring in gold-deep, disabled while the image is being prepared.
- Feedback: Good. "Preparing your image…" status, then preview; every outcome has text, none silent.
- Mapping: Good. The preview is the 9:16 card; the name box changes the name line in it. In Arabic the card mirrors (emoji rows fill from the right, canvas direction rtl).
- Constraints and privacy: Good. Name off by default, hidden if the account has no name, emails never drawn (tested), no upload, nothing stored, only the person's own stamps.
- Conceptual model: Good. "Made on this device. Nothing is uploaded or stored." says how it works.
- Image itself: content stays inside the Stories safe area (250 px top and bottom, tested); AA contrast (ivoire and gold-soft on cedar); no invented numbers.

## Findings
| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | Low | In the error state the Share button is disabled (faded) and only the alert explains why | Kept: alert is adjacent and has Try again |
| 2 | Low | FR/AR strings need a native read (MSJ-207) | Open, tracked |
| 3 | Low | Arabic rank text uses the system Arabic face (Playfair has no Arabic) | Accepted, renders well in Chromium |
No Medium or above.

**Score: 9/10**
