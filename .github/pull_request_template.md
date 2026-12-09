<!-- Title: MSJ-<n>: short description (the Branch policy check enforces it). Target `preprod`, then `master` from the same feature branch (never `preprod` → `master`). -->

**Jira:** MSJ-

## What changed

## Environments
- [ ] Feature matrix (`config/features.ts`) updated if a screen is added or promoted
- [ ] New migration? Applied to preprod by CI; production is applied by the owner before merging to `master`

## Proof
- [ ] `npx tsc --noEmit` · `npx vitest run` · `npm run build`
- [ ] SQL tests (`supabase/tests/run-local.sh …`) if the database changed
- [ ] Checked on pp.moroccoaitour.com (for `preprod` → `master`)

## UI change (skip if no visible change) — UX definition of done, MSJ-306
<!-- Screenshots: `npm run build && npx vite preview --port 4173 &` then `npm run ux:shots -- before /path` on the
     base branch and `npm run ux:shots -- after /path` on yours (390×844 and 1366×850, page height in phone screens). -->
- [ ] Before/after screenshots at 390×844 and 1366×850 for each changed screen, pasted below
- [ ] Norman checklist (`.claude/skills/don-norman-principles-audit`), answered for each changed screen:
  - What can I do here? (main action visible without scrolling on a phone)
  - Is every control labelled? (no icon-only control without visible text or a tooltip)
  - What tells me it worked? (feedback next to the control, naming what changed)
  - Is the effect next to the control? (or a sticky summary that leads to it)
- [ ] Every visible string in `services/i18n.ts` in EN, FR and AR (no hard-coded English); RTL checked once
- [ ] Tap targets ≥ 44 px, visible keyboard focus, AA contrast; axe step in `scripts/e2e.mjs` still clean
- [ ] No price, rating, review or availability unless verified (`services/pricing.ts`); crawl check
      `CRAWL_ONLY=invented-number` green (MSJ-305)
- [ ] Bookings stay requests: no "Pay", "Checkout" or "Total due" (MSJ-186)
- [ ] A failure-library test names the Jira key, e.g. `(MSJ-307)`, and fails on the old code

| Screen | Before | After |
| --- | --- | --- |
|  |  |  |

## Rollback
<!-- How to undo: revert commit, rollback SQL in supabase/rollback/, or redeploy release/vX.Y.Z -->
