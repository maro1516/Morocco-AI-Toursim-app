# Contributing: branches, environments, releases

Full detail: [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md) (ADR-013).

## Flow (docs/runbooks/promotion.md)
```
feat/MSJ-123-short-name ──PR──▶ preprod   (pre-production, check it there)
        └──────────────PR──▶ master    (moroccoaitour.com, owner approves the deploy)
```
1. Branch from `master`, named `feat/`, `fix/`, `chore/` or `docs/` + Jira key (`feat/MSJ-291-iam`). Urgent prod fix:
   `hotfix/MSJ-n-…`, PR into `master` only, then merge `master` back into `preprod`. Agent sessions use `claude/…`
   and Dependabot `dependabot/…`: both are accepted as they cannot choose their branch name.
2. PR title starts with the Jira key (`MSJ-290: branch policy`). Open it into `preprod` with the template.
   Required checks: `test` and `database` (ci.yml), `Branch policy` (branch-policy.yml), `Feature gate`.
3. Merge into `preprod` with a merge commit → pre-production deploys. Check the feature there.
4. PR from the **same feature branch** into `master` (never `preprod` → `master`: it would promote every feature at
   once; the `Branch policy` check rejects it). Merge → `Deploy production` waits for the owner's approval.
5. After a release, cut `release/vX.Y.Z` from `master` as the rollback point; the owner tags it.

## Rules
- Never push to `master` or `preprod` directly: the rulesets in `.github/rulesets/` reject it once imported.
- Merged branches are deleted automatically on merge (repo setting). Leftovers: run **Actions > Prune merged
  branches** (dry run first). Branches with a closed, unmerged PR or no PR are listed for the owner, never deleted.
- Commits: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`), Jira key in the PR title.
- Database changes = a new file in `supabase/migrations/` (never edit an applied one) + a SQL test.
- New screens start in `['development', 'preprod']` in `config/features.ts`; adding `'production'` is its own PR.
- Admin-only things are IAM permissions (migration 030), checked in Postgres, never only in the UI.
- UI changes follow the UX definition of done in the PR template ("UI change" section, MSJ-306):
  screenshots at 390×844 and 1366×850 (`npm run ux:shots`), Norman checklist, EN/FR/AR, tap targets, no invented numbers.
- No secrets in the repo. Public Supabase URL/key per environment live in `.env.<mode>`.

## One-time GitHub settings (owner, MSJ-290)
The repo is public, so rulesets work on GitHub Free. Agent sessions cannot change repo settings.
- **Settings > Rules > Rulesets > New ruleset > Import a ruleset**: import `.github/rulesets/master.json`, then
  `.github/rulesets/preprod.json`. Effect: no direct push, no force-push, no deletion, PR required, and the four
  checks above must be green. No review count is required: PRs opened by sessions are under the owner's account,
  and GitHub does not let an author approve their own PR. The production gate is the `production` environment approval.
- **Settings > General > Pull Requests**: "Automatically delete head branches" is already on (checked 2026-12-09).
