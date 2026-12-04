<!-- Title: MSJ-<n> short description. Target `preprod` (only `preprod` or `hotfix/*` go into `master`). -->

**Jira:** MSJ-

## What changed

## Environments
- [ ] Feature matrix (`config/features.ts`) updated if a screen is added or promoted
- [ ] New migration? Applied to preprod by CI; production is applied by the owner before merging to `master`

## Proof
- [ ] `npx tsc --noEmit` · `npx vitest run` · `npm run build`
- [ ] SQL tests (`supabase/tests/run-local.sh …`) if the database changed
- [ ] Checked on pp.moroccoaitour.com (for `preprod` → `master`)

## Rollback
<!-- How to undo: revert commit, rollback SQL in supabase/rollback/, or redeploy release/vX.Y.Z -->
